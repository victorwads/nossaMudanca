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
import { chatDeadline } from './chatDeadline';
import {
  isLocationQuestion,
  locationEvidenceForAnswer,
  locationToolAllowed,
  selectedLocationEvidence,
} from './chatLocation';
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
  confirm: (call: ChatToolCall, signal?: AbortSignal) => Promise<boolean>;
  /** Must read the current human-controlled grant for each tool call. */
  isAutoConfirmed?: () => boolean;
  onEvent: (event: ChatTurnEvent) => void;
  signal?: AbortSignal;
  /** Limite de idas e voltas com ferramentas numa mesma pergunta. */
  maxRounds?: number;
  stepTimeoutMs?: number;
  /** Built-in suggestions already known to require app data. */
  forceTools?: boolean;
  optimizeContext?: boolean;
  requestContext?: string;
  prepareImage?: (image: ChatInlineImage, signal?: AbortSignal) => Promise<ChatInlineImage>;
}

const REJECTED = { error: modelMessages.rejected };
const MAX_TOOL_ROUNDS = 6;
const MAX_TOOL_CALLS = 12;
const FINAL_INSTRUCTION =
  'The tool loop has ended. Answer the last question now, in its language, using only verified evidence below. State uncertainty and any incomplete or failed steps. A timed-out write may still have taken effect; do not claim it succeeded or failed without evidence. Never request more tools.';
const LIMITED =
  'This action was not run because the tool limit was reached or the lookup already has enough evidence.';
const TOOL_TIMEOUT =
  'A etapa não terminou a tempo; alterações podem ter sido aplicadas. Confira antes de repetir.';

export async function runChatTurn(options: ChatTurnOptions): Promise<ChatMessage[]> {
  const { providers, system, tools, confirm, onEvent, signal } = options;
  const maxRounds = Math.max(0, Math.min(MAX_TOOL_ROUNDS, options.maxRounds ?? MAX_TOOL_ROUNDS));
  const timeout = options.stepTimeoutMs ?? 30_000;
  const maxMs = Math.max(
    90_000,
    ...providers.map(({ modelTimeoutMs }) => (modelTimeoutMs ?? 0) + 90_000),
  );
  const exploration = signal
    ? AbortSignal.any([signal, AbortSignal.timeout(maxMs)])
    : AbortSignal.timeout(maxMs);
  let providerIndex = 0;
  const messages: ChatMessage[] = [...options.messages];
  const last = messages.at(-1);
  if (last?.role === 'user' && options.requestContext)
    messages[messages.length - 1] = { ...last, appContext: options.requestContext };
  const locating = last?.role === 'user' && isLocationQuestion(last.text);
  const byName = new Map(tools.map((tool) => [tool.declaration.name, tool]));
  const catalog = options.optimizeContext ? createChatToolCatalog(tools, messages) : null;
  const initialContext = options.optimizeContext ? boundedChatHistory(messages) : [...messages];
  const start = messages.length;
  const allDeclarations = tools.map((tool) => tool.declaration);
  const inlineImages = new Map<string, ChatInlineImage>();
  const evidence: ChatToolResult[] = [];
  const attempts = new Map<string, number>();
  let imageBudget = options.prepareImage ? 600_000 : 16 * 1024 * 1024;
  let totalCalls = 0;
  let visibleCandidates = false;

  async function ask(
    provider: ChatProvider,
    declarations: readonly ChatToolDeclaration[],
    context: readonly ChatMessage[],
    parent: AbortSignal | undefined,
    forceTools = false,
    finalAnswer = false,
  ) {
    const source = { provider: provider.id, model: provider.model };
    return chatDeadline(
      parent,
      options.stepTimeoutMs ?? provider.modelTimeoutMs ?? timeout,
      async (deadline) => {
        let reply: AssistantMessage | undefined;
        for await (const event of provider.send({
          system,
          messages: context,
          tools: declarations,
          signal: deadline,
          ...(forceTools && declarations.length ? { forceTools: true } : {}),
          ...(finalAnswer ? { finalAnswer: true } : {}),
          ...(!finalAnswer && inlineImages.size ? { inlineImages: new Map(inlineImages) } : {}),
        })) {
          deadline.throwIfAborted();
          if (event.type === 'text') onEvent({ type: 'text', delta: event.delta, source });
          else if (event.type === 'usage') onEvent({ type: 'usage', usage: event.usage, source });
          else reply = event.message;
        }
        deadline.throwIfAborted();
        if (!reply || (!reply.text.trim() && !reply.toolCalls.length))
          throw new Error('Provider completed without an answer');
        return { ...reply, source };
      },
    );
  }

  async function showAnswerEvidence(answer: string) {
    if (locating && !visibleCandidates) {
      const show = byName.get('ui_show');
      const items = locationEvidenceForAnswer(evidence, answer);
      if (show && items.length) {
        const call = {
          id: `summary-${start}`,
          name: 'ui_show',
          args: { items, display: 'inline' },
        };
        try {
          const output = await chatDeadline(signal, Math.min(timeout, 5_000), () =>
            show.execute(call.args),
          );
          if (output.presentation?.length) {
            onEvent({ type: 'tool-start', call, awaiting: false });
            onEvent({
              type: 'tool-end',
              call,
              status: 'done',
              response: output.response,
              durationMs: null,
              presentation: output.presentation,
            });
          }
        } catch {
          signal?.throwIfAborted();
        }
      }
    }
  }

  async function finish(): Promise<ChatMessage[]> {
    signal?.throwIfAborted();
    onEvent({ type: 'assistant-retry' });
    const provider = providers[providerIndex];
    if (!provider) throw new ChatProvidersError([]);
    const results = evidence.filter(({ name }) => !name.startsWith('tools_'));
    const facts = results.map(({ name, response }) => ({
      name,
      response: compactToolResponse(response, name),
    }));
    const question = last?.role === 'user' ? last.text : '';
    const presentationHint = locating
      ? ' One short sentence about the requested item only. State a direct match plainly; distinguish similar alternatives from an exact match. Say you did not find it if there is no match, or that you could not check if the search failed. Do not describe media.'
      : '';
    const context = `${question}\n\n${FINAL_INSTRUCTION}${presentationHint}\n${JSON.stringify(facts)}`;
    try {
      const reply = await ask(provider, [], [{ role: 'user', text: context }], signal, false, true);
      if (!reply.text.trim() || reply.toolCalls.length)
        throw new Error('Provider did not produce a final text answer');
      await showAnswerEvidence(reply.text);
      messages.push(reply);
      onEvent({ type: 'assistant-done', message: reply });
      return messages;
    } catch (error) {
      onEvent({ type: 'assistant-retry' });
      throw new ChatProvidersError([{ provider: provider.id, error }]);
    }
  }

  for (let round = 0; round < maxRounds; round++) {
    const available = catalog?.declarations() ?? allDeclarations;
    const declarations = locating
      ? available.filter(({ name }) => locationToolAllowed(name, attempts.get(name) ?? 0))
      : available;
    let reply: AssistantMessage | undefined;
    let needsToolCall = round === 0 && (options.forceTools === true || locating);
    const failures: ChatProviderFailure[] = [];
    while (!reply) {
      signal?.throwIfAborted();
      const provider = providers[providerIndex];
      if (!provider) throw new ChatProvidersError(failures);
      try {
        reply = await ask(
          provider,
          declarations,
          [...initialContext, ...messages.slice(start)],
          exploration,
          needsToolCall,
        );
      } catch (error) {
        signal?.throwIfAborted();
        failures.push({ provider: provider.id, error });
        const local = provider.id === 'gemini-nano-local';
        const canRetry = canFallback(error) || (local && !(error instanceof ChatProviderError));
        if (canRetry && !exploration.aborted && providerIndex + 1 < providers.length) {
          if (
            round === 0 &&
            local &&
            error instanceof ChatProviderError &&
            error.code === 'requires-tools'
          )
            needsToolCall = true;
          onEvent({ type: 'assistant-retry' });
          providerIndex++;
          continue;
        }
        // Setup/consent failures before any tool work keep the actionable original error.
        if (round === 0 && !(error instanceof DOMException && error.name === 'TimeoutError'))
          throw new ChatProvidersError(failures);
        return finish();
      }
    }
    if (!reply.toolCalls.length) {
      await showAnswerEvidence(reply.text);
      messages.push(reply);
      onEvent({ type: 'assistant-done', message: reply });
      return messages;
    }
    messages.push(reply);
    onEvent({ type: 'assistant-done', message: reply });

    const results: ChatToolResult[] = [];
    let interrupted = false;
    for (const requestedCall of reply.toolCalls) {
      const call =
        locating && requestedCall.name === 'ui_show'
          ? {
              ...requestedCall,
              args: {
                items: selectedLocationEvidence(evidence.concat(results), requestedCall.args.items),
                display: 'inline',
              },
            }
          : requestedCall;
      signal?.throwIfAborted();
      const count = attempts.get(call.name) ?? 0;
      if (
        interrupted ||
        totalCalls >= MAX_TOOL_CALLS ||
        (locating && !locationToolAllowed(call.name, count))
      ) {
        results.push({ id: call.id, name: call.name, response: { error: LIMITED } });
        interrupted = true;
        continue;
      }
      totalCalls++;
      attempts.set(call.name, count + 1);
      const discoveryResult = catalog?.discover(call);
      if (discoveryResult) {
        results.push({ id: call.id, name: call.name, response: discoveryResult });
        interrupted = 'error' in discoveryResult;
        continue;
      }
      const tool = catalog ? catalog.get(call.name) : byName.get(call.name);
      const awaiting = Boolean(tool?.needsConfirmation && !options.isAutoConfirmed?.());
      onEvent({ type: 'tool-start', call, awaiting });
      const startedAt = performance.now();
      let response: Record<string, unknown>;
      let output: ChatToolOutput | undefined;
      let declined = false;
      try {
        if (!tool) throw new Error(modelMessages.unknownTool(call.name));
        if (awaiting)
          declined = !(await chatDeadline(exploration, timeout, (deadline) =>
            confirm(call, deadline),
          ));
        if (declined) response = REJECTED;
        else {
          if (awaiting) onEvent({ type: 'tool-running', call });
          output = await chatDeadline(exploration, timeout, () => tool.execute(call.args));
          response = output.response;
          if (output.image) {
            if (options.prepareImage && inlineImages.size >= 2)
              response = { ...response, note: modelMessages.imageBudget };
            else {
              const original = output.image;
              const image = await chatDeadline(
                exploration,
                timeout,
                (deadline) =>
                  options.prepareImage?.(original, deadline) ?? Promise.resolve(original),
              );
              if (image.data.length <= imageBudget) {
                inlineImages.set(call.id, image);
                imageBudget -= image.data.length;
              } else response = { ...response, note: modelMessages.imageBudget };
            }
          }
        }
      } catch (error) {
        signal?.throwIfAborted();
        response = {
          error:
            error instanceof DOMException && error.name === 'TimeoutError'
              ? TOOL_TIMEOUT
              : error instanceof Error
                ? error.message
                : String(error),
        };
      }
      const failed = !declined && 'error' in response;
      interrupted ||= failed;
      visibleCandidates ||= call.name === 'ui_show' && Boolean(output?.presentation?.length);
      onEvent({
        type: 'tool-end',
        call,
        status: declined ? 'rejected' : failed ? 'error' : 'done',
        response,
        durationMs: declined ? null : Math.round(performance.now() - startedAt),
        ...(output?.presentation?.length ? { presentation: output.presentation } : {}),
      });
      results.push({
        id: call.id,
        name: call.name,
        response: options.optimizeContext ? compactToolResponse(response, call.name) : response,
      });
    }
    evidence.push(...results);
    messages.push({ role: 'tool', results });
    if (
      interrupted ||
      totalCalls >= MAX_TOOL_CALLS ||
      (locating && visibleCandidates && (attempts.get('boxes_search') ?? 0) > 0)
    )
      return finish();
  }
  return finish();
}
