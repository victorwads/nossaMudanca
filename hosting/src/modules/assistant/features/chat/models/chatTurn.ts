import type {
  AssistantMessage,
  ChatMessage,
  ChatProvider,
  ChatToolCall,
  ChatToolDeclaration,
  ChatToolResult,
  ChatUsage,
} from './chatProvider';
import { modelMessages } from './modelMessages';

/** Ferramenta pronta para o chat: declaração + execução local + se pede confirmação. */
export interface ChatTool {
  declaration: ChatToolDeclaration;
  title: string;
  /** Altera dados (create/update/remove/change_code): o usuário confirma antes. */
  needsConfirmation: boolean;
  execute: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
}

export type ChatTurnEvent =
  | { type: 'text'; delta: string }
  | { type: 'assistant-done' }
  | { type: 'tool-start'; call: ChatToolCall; awaiting: boolean }
  | { type: 'tool-running'; call: ChatToolCall }
  | {
      type: 'tool-end';
      call: ChatToolCall;
      status: 'done' | 'error' | 'rejected';
      response: Record<string, unknown>;
    }
  | { type: 'usage'; usage: ChatUsage };

export interface ChatTurnOptions {
  provider: ChatProvider;
  system: string;
  /** Histórico até a pergunta nova (inclusive). */
  messages: readonly ChatMessage[];
  tools: readonly ChatTool[];
  confirm: (call: ChatToolCall) => Promise<boolean>;
  onEvent: (event: ChatTurnEvent) => void;
  signal?: AbortSignal;
  /** Limite de idas e voltas com ferramentas numa mesma pergunta. */
  maxRounds?: number;
}

const REJECTED = { error: modelMessages.rejected };

/**
 * Executa uma pergunta: chama o modelo, roda as ferramentas pedidas (confirmando as que
 * alteram dados), devolve os resultados e repete até o modelo responder só com texto.
 * Devolve o transcript completo, incluindo as mensagens novas.
 */
export async function runChatTurn(options: ChatTurnOptions): Promise<ChatMessage[]> {
  const { provider, system, tools, confirm, onEvent, signal, maxRounds = 8 } = options;
  const messages: ChatMessage[] = [...options.messages];
  const byName = new Map(tools.map((tool) => [tool.declaration.name, tool]));
  const declarations = tools.map((tool) => tool.declaration);

  for (let round = 0; round < maxRounds; round += 1) {
    let final: AssistantMessage | null = null;
    for await (const event of provider.send({
      system,
      messages,
      tools: declarations,
      ...(signal ? { signal } : {}),
    })) {
      if (event.type === 'text') onEvent({ type: 'text', delta: event.delta });
      else if (event.type === 'usage') onEvent({ type: 'usage', usage: event.usage });
      else final = event.message;
    }
    final ??= { role: 'assistant', text: '', toolCalls: [] };
    messages.push(final);
    onEvent({ type: 'assistant-done' });
    if (final.toolCalls.length === 0) return messages;

    const results: ChatToolResult[] = [];
    for (const call of final.toolCalls) {
      signal?.throwIfAborted();
      const tool = byName.get(call.name);
      if (!tool) {
        const response = { error: modelMessages.unknownTool(call.name) };
        onEvent({ type: 'tool-start', call, awaiting: false });
        onEvent({ type: 'tool-end', call, status: 'error', response });
        results.push({ id: call.id, name: call.name, response });
        continue;
      }
      onEvent({ type: 'tool-start', call, awaiting: tool.needsConfirmation });
      if (tool.needsConfirmation) {
        const accepted = await confirm(call);
        signal?.throwIfAborted();
        if (!accepted) {
          onEvent({ type: 'tool-end', call, status: 'rejected', response: REJECTED });
          results.push({ id: call.id, name: call.name, response: REJECTED });
          continue;
        }
        onEvent({ type: 'tool-running', call });
      }
      let response: Record<string, unknown>;
      try {
        response = await tool.execute(call.args);
      } catch (error) {
        response = { error: error instanceof Error ? error.message : String(error) };
      }
      onEvent({ type: 'tool-end', call, status: 'error' in response ? 'error' : 'done', response });
      results.push({ id: call.id, name: call.name, response });
    }
    messages.push({ role: 'tool', results });
  }
  return messages;
}
