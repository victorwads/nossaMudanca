import {
  pendingReviewResult,
  type AppToolsPort,
  type BoxForReview,
} from '@nossa-mudanca/app-tools';
import { vi } from 'vitest';
import { createChatTools } from './chatTools';
import type { ChatMessage } from '../models/chatProvider';
import { ENABLE_DOMAINS } from '../models/chatToolCatalog';

const itemName = 'Prato';
const audioTranscript = 'Separei os pratos.';
const reviewRequest = 'revise as caixas';
const followUpRequest = 'Quais itens vieram no resultado?';

function box(code: string, count: number, empty = false): BoxForReview {
  return {
    code,
    name: code,
    category: '',
    aiReview: { status: 'pending' },
    expectedContentChangedAt: null,
    items: empty ? [] : [{ id: 'plate', name: itemName, quantity: 1, description: '' }],
    photos: Array.from({ length: count }, (_, i) => {
      const description = `Foto ${code}/${i}: ${'fragmento sintético. '.repeat(25)}`;
      return { path: `${code}/p${i}`, description, extractedText: '', createdAt: '' };
    }),
    audios: [{ path: `${code}/a1`, transcript: audioTranscript, createdAt: '' }],
  };
}

export const reviewFixture = pendingReviewResult({ moveId: 'active-move' }, [
  box('CX-001', 24),
  box('CX-002', 9, true),
]);
export const reviewToolName = 'boxes_list_pending_review';
export const reviewQuestion = { role: 'user', text: reviewRequest } as const;
export const followUp = { role: 'user', text: followUpRequest } as const;

export const priorDomainActivation: ChatMessage[] = [
  reviewQuestion,
  {
    role: 'assistant',
    text: '',
    toolCalls: [{ id: 'domain', name: ENABLE_DOMAINS, args: { domains: ['boxes'] } }],
  },
  {
    role: 'tool',
    results: [{ id: 'domain', name: ENABLE_DOMAINS, response: { enabledDomains: ['boxes'] } }],
  },
];

export function fixtureTools() {
  const listPendingReview = vi
    .fn<AppToolsPort['listPendingReview']>()
    .mockResolvedValue(reviewFixture);
  const port = { listPendingReview } as unknown as Parameters<typeof createChatTools>[0];
  return { listPendingReview, tools: createChatTools(port, { uid: 'fixture' }, 'active-move') };
}
