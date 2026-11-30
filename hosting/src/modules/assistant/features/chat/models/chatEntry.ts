import type { ChatMessage } from './chatProvider';

export type ToolEntryStatus = 'running' | 'awaiting' | 'done' | 'error' | 'rejected';

/** O que a tela mostra (o transcript do provedor fica em Conversation.messages). */
export type ChatEntry =
  | { id: string; kind: 'user'; text: string }
  | { id: string; kind: 'assistant'; text: string }
  | {
      id: string;
      kind: 'tool';
      callId: string;
      name: string;
      args: Record<string, unknown>;
      status: ToolEntryStatus;
      /** Resumo do resultado (null enquanto roda/espera). */
      result: string | null;
    }
  | { id: string; kind: 'error'; text: string };

/** Uma conversa por usuário e mudança, guardada só no aparelho (IndexedDB). */
export interface Conversation {
  key: string;
  uid: string;
  moveId: string;
  entries: ChatEntry[];
  messages: ChatMessage[];
  updatedAt: string;
}

export const conversationKey = (uid: string, moveId: string) => `${uid}__${moveId}`;

export function emptyConversation(uid: string, moveId: string, now: string): Conversation {
  return {
    key: conversationKey(uid, moveId),
    uid,
    moveId,
    entries: [],
    messages: [],
    updatedAt: now,
  };
}

const RESULT_LIMIT = 600;

/** Resumo do retorno de uma ferramenta para o cartão (JSON identado e cortado). */
export function summarizeToolResult(response: Record<string, unknown>): string {
  const value = 'error' in response ? response.error : response.result;
  let text: string;
  try {
    text = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  } catch {
    text = String(value);
  }
  return text.length > RESULT_LIMIT ? text.slice(0, RESULT_LIMIT) + '…' : text;
}
