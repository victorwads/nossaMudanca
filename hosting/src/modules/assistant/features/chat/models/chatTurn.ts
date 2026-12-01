import {
  canFallback,
  ChatProviderError,
  ChatProvidersError,
  type AssistantMessage,
  type ChatMessage,
  type ChatInlineImage,
  type ChatProvider,
  type ChatProviderFailure,
  type ChatSource,
  type ChatToolCall,
  type ChatToolDeclaration,
  type ChatToolResult,
  type ChatUsage,
} from './chatProvider';
import { boundedChatHistory, compactToolResponse } from './chatContext';
import { createChatToolCatalog } from './chatToolCatalog';
import { modelMessages } from './modelMessages';
import type { ChatPresentationItem } from './chatPresentation';

export interface ChatToolOutput {
  response: Record<string, unknown>;
  image?: ChatInlineImage;
  presentation?: ChatPresentationItem[];
}

/** Ferramenta pronta para o chat: declaração + execução local + se pede confirmação. */
export interface ChatTool {
  declaration: ChatToolDeclaration;
  /** Only operations tagged destructive require a human confirmation. */
  needsConfirmation: boolean;
  /** True for queries and presentation; absent is not safe to replay. */
  readOnly?: boolean;
  execute: (args: Record<string, unknown>) => Promise<ChatToolOutput>;
}

export type ChatTurnEvent =
  | { type: 'text'; delta: string; source: ChatSource }
  | { type: 'assistant-retry' }
  | { type: 'assistant-done'; message: AssistantMessage }
  | { type: 'tool-start'; call: ChatToolCall; awaiting: boolean }
  | { type: 'tool-running'; call: ChatToolCall }
  | {
      type: 'tool-end';
      call: ChatToolCall;
      status: 'done' | 'error' | 'rejected';
      response: Record<string, unknown>;
      durationMs: number | null;
      presentation?: ChatPresentationItem[];
    }
  | { type: 'usage'; usage: ChatUsage; source: ChatSource };

export interface ChatTurnOptions {
  providers: readonly ChatProvider[];
  system: string;
  /** Histórico até a pergunta nova (inclusive). */
  messages: readonly ChatMessage[];
  tools: readonly ChatTool[];
  confirm: (call: ChatToolCall) => Promise<boolean>;
  /** Must read the current human-controlled grant for each tool call. */
  isAutoConfirmed?: () => boolean;
  onEvent: (event: ChatTurnEvent) => void;
  signal?: AbortSignal;
  /** Limite de idas e voltas com ferramentas numa mesma pergunta. */
  maxRounds?: number;
  /** Built-in suggestions already known to require app data. */
  forceTools?: boolean;
  optimizeContext?: boolean;
  requestContext?: string;
  prepareImage?: (image: ChatInlineImage, signal?: AbortSignal) => Promise<ChatInlineImage>;
}

const REJECTED = { error: modelMessages.rejected };

/**
 * Executa uma pergunta: chama o modelo, roda as ferramentas pedidas (confirmando as que
 * são destrutivas), devolve os resultados e repete até o modelo responder só com texto.
 * Devolve o transcript completo, incluindo as mensagens novas.
 */
export async function runChatTurn(options: ChatTurnOptions): Promise<ChatMessage[]> {
  const { providers, system, tools, confirm, onEvent, signal, maxRounds = 8 } = options;
  let providerIndex = 0;
  const messages: ChatMessage[] = [...options.messages];
  const last = messages.at(-1);
  if (last?.role === 'user' && options.requestContext)
    messages[messages.length - 1] = { ...last, appContext: options.requestContext };
  const byName = new Map(tools.map((tool) => [tool.declaration.name, tool]));
  const catalog = options.optimizeContext ? createChatToolCatalog(tools, messages) : null;
  const initialContext = options.optimizeContext ? boundedChatHistory(messages) : [...messages];
  const start = messages.length;
  const allDeclarations = tools.map((tool) => tool.declaration);
  const inlineImages = new Map<string, ChatInlineImage>();
  // Leave headroom for the rest of the request within Firebase AI Logic’s inline limit.
  let imageBudget = options.prepareImage ? 600_000 : 16 * 1024 * 1024;

  for (let round = 0; round < maxRounds; round += 1) {
    const declarations = catalog?.declarations() ?? allDeclarations;
    let final: AssistantMessage | null = null;
    let needsToolCall = round === 0 && options.forceTools === true;
    const failures: ChatProviderFailure[] = [];
    // Reenvia apenas a rodada do modelo, nunca as ferramentas já executadas.
    while (!final) {
      signal?.throwIfAborted();
      const provider = providers[providerIndex];
      if (!provider) throw new ChatProvidersError(failures);
      const source = { provider: provider.id, model: provider.model };
      let reply: AssistantMessage | undefined;
      try {
        for await (const event of provider.send({
          system,
          messages: [...initialContext, ...messages.slice(start)],
          tools: declarations,
          ...(inlineImages.size ? { inlineImages: new Map(inlineImages) } : {}),
          ...(needsToolCall && declarations.length ? { forceTools: true } : {}),
          ...(signal ? { signal } : {}),
        })) {
          signal?.throwIfAborted();
          if (event.type === 'text') onEvent({ type: 'text', delta: event.delta, source });
          else if (event.type === 'usage') onEvent({ type: 'usage', usage: event.usage, source });
          else reply = event.message;
        }
        if (!reply) throw new Error('Provider completed without a message');
      } catch (error) {
        failures.push({ provider: provider.id, error });
        const local = provider.id === 'gemini-nano-local';
        // An experimental local failure must not block an authorized cloud route.
        const fallback = canFallback(error) || (local && !(error instanceof ChatProviderError));
        if (signal?.aborted || !fallback || providerIndex + 1 >= providers.length) {
          throw new ChatProvidersError(failures);
        }
        if (
          round === 0 &&
          local &&
          error instanceof ChatProviderError &&
          error.code === 'requires-tools'
        )
          needsToolCall = true;
        onEvent({ type: 'assistant-retry' });
        providerIndex += 1;
        continue;
      }
      final = { ...reply, source };
    }
    messages.push(final);
    onEvent({ type: 'assistant-done', message: final });
    if (final.toolCalls.length === 0) return messages;

    const results: ChatToolResult[] = [];
    for (const call of final.toolCalls) {
      signal?.throwIfAborted();
      const discoveryResult = catalog?.discover(call);
      if (discoveryResult) {
        results.push({ id: call.id, name: call.name, response: discoveryResult });
        continue;
      }
      const tool = catalog ? catalog.get(call.name) : byName.get(call.name);
      if (!tool) {
        const response = { error: modelMessages.unknownTool(call.name) };
        onEvent({ type: 'tool-start', call, awaiting: false });
        onEvent({ type: 'tool-end', call, status: 'error', response, durationMs: 0 });
        results.push({ id: call.id, name: call.name, response });
        continue;
      }
      const awaiting = tool.needsConfirmation && !options.isAutoConfirmed?.();
      onEvent({ type: 'tool-start', call, awaiting });
      if (awaiting) {
        const accepted = await confirm(call);
        signal?.throwIfAborted();
        if (!accepted) {
          onEvent({
            type: 'tool-end',
            call,
            status: 'rejected',
            response: REJECTED,
            durationMs: null,
          });
          results.push({ id: call.id, name: call.name, response: REJECTED });
          continue;
        }
        onEvent({ type: 'tool-running', call });
      }
      const startedAt = performance.now();
      let output: ChatToolOutput;
      try {
        output = await tool.execute(call.args);
      } catch (error) {
        output = { response: { error: error instanceof Error ? error.message : String(error) } };
      }
      signal?.throwIfAborted();
      let { response } = output;
      if (output.image) {
        try {
          if (options.prepareImage && inlineImages.size >= 2) throw new Error();
          const image = options.prepareImage
            ? await options.prepareImage(output.image, signal)
            : output.image;
          if (image.data.length > imageBudget) throw new Error();
          inlineImages.set(call.id, image);
          imageBudget -= image.data.length;
        } catch {
          signal?.throwIfAborted();
          response = { ...response, note: modelMessages.imageBudget };
        }
      }
      onEvent({
        type: 'tool-end',
        call,
        status: 'error' in response ? 'error' : 'done',
        response,
        durationMs: Math.round(performance.now() - startedAt),
        ...(output.presentation?.length ? { presentation: output.presentation } : {}),
      });
      results.push({
        id: call.id,
        name: call.name,
        response: options.optimizeContext ? compactToolResponse(response, call.name) : response,
      });
    }
    messages.push({ role: 'tool', results });
  }
  return messages;
}
