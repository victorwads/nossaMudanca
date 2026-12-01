import type { ToolSummary } from '@nossa-mudanca/app-tools';
import type { ChatMessage, ChatSource } from './chatProvider';
import type { ConversationTokens } from './conversationTokens';
import type { ChatMediaRef } from './chatMedia';
import type { ChatEntityRef } from './chatEntity';
import type { ChatPresentationItem } from './chatPresentation';

export type ToolEntryStatus = 'running' | 'awaiting' | 'done' | 'error' | 'rejected';

/** O que a tela mostra (o transcript do provedor fica em Conversation.messages). */
export type ChatEntry =
  | {
      id: string;
      kind: 'user';
      text: string;
      forceTools?: boolean;
      readOnly?: boolean;
      tokenUsage?: ConversationTokens;
    }
  | { id: string; kind: 'assistant'; text: string; source?: ChatSource }
  | {
      id: string;
      kind: 'tool';
      callId: string;
      name: string;
      args: Record<string, unknown>;
      status: ToolEntryStatus;
      result: string | null;
      summary?: ToolSummary;
      presentation?: ChatPresentationItem[];
      /** Legacy persisted presentations; ordinary tool results no longer render these. */
      media?: ChatMediaRef[];
      entities?: ChatEntityRef[];
      durationMs?: number | null;
    }
  | { id: string; kind: 'error'; text: string; actions?: { label: string; url: string }[] };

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

/** Limita payloads extremos (ex.: áudio em base64) no histórico visual. */
export function formatToolResult(response: Record<string, unknown>): string {
  const text = JSON.stringify(response, null, 2);
  const limit = 64_000;
  return text.length > limit ? text.slice(0, limit) + '…' : text;
}
