import type { ChatUsage } from './chatProvider';
import type { ChatEntry } from './chatEntry';

export const CONVERSATION_TOKEN_LIMIT = 128_000;
const WARNING_THRESHOLD = 0.9;

export interface ConversationTokens {
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number;
  estimated: boolean;
}

const zero: ConversationTokens = {
  inputTokens: 0,
  outputTokens: 0,
  cachedInputTokens: 0,
  estimated: false,
};
const count = (value: number | undefined) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;

export function addConversationTokens(
  total: ConversationTokens | undefined,
  usage: ChatUsage,
): ConversationTokens {
  const previous = total ?? zero;
  const input = count(usage.inputTokens);
  return {
    inputTokens: previous.inputTokens + input,
    outputTokens: previous.outputTokens + count(usage.outputTokens),
    cachedInputTokens: previous.cachedInputTokens + Math.min(input, count(usage.cachedInputTokens)),
    estimated: previous.estimated || usage.estimated === true,
  };
}

export function conversationTokenBudget(entries: readonly ChatEntry[]) {
  const usage = entries.reduce(
    (total, entry) =>
      entry.kind === 'user' && entry.tokenUsage
        ? addConversationTokens(total, entry.tokenUsage)
        : total,
    zero,
  );
  // Cache reads are already part of inputTokens, so never count them twice.
  const total = usage.inputTokens + usage.outputTokens;
  return {
    usage,
    total,
    limit: CONVERSATION_TOKEN_LIMIT,
    reached: total >= CONVERSATION_TOKEN_LIMIT,
    near: total >= WARNING_THRESHOLD * CONVERSATION_TOKEN_LIMIT,
  };
}
