import { expect, it } from 'vitest';
import { fragmentRecord, restoreRecords } from '../services/conversationRecords';
import type { ChatEntry } from './chatEntry';
import {
  addConversationTokens,
  conversationTokenBudget,
  CONVERSATION_TOKEN_LIMIT,
} from './conversationTokens';

it('preserves cumulative input, output and cache when the conversation reloads', () => {
  const first = addConversationTokens(undefined, {
    inputTokens: 4000,
    outputTokens: 40,
    cachedInputTokens: 3300,
  });
  const second = addConversationTokens(first, {
    inputTokens: 1600,
    outputTokens: 30,
    estimated: true,
  });
  const entry: ChatEntry = { id: 'question', kind: 'user', text: 'test', tokenUsage: second };
  const restored = restoreRecords(fragmentRecord('turn', 'entry', 0, entry));
  expect(restored.messages).toEqual([]);
  expect(conversationTokenBudget(restored.entries)).toMatchObject({
    total: 5670,
    usage: { inputTokens: 5600, outputTokens: 70, cachedInputTokens: 3300, estimated: true },
  });
});

it('warns at 90 percent and blocks at the limit without counting cache twice', () => {
  const budget = (n: number) =>
    conversationTokenBudget([
      {
        id: 'q',
        kind: 'user',
        text: 'test',
        tokenUsage: addConversationTokens(undefined, {
          inputTokens: n,
          outputTokens: 0,
          cachedInputTokens: n,
        }),
      },
    ]);
  expect(budget(115199)).toMatchObject({ near: false, reached: false });
  expect(budget(115200)).toMatchObject({ near: true, reached: false });
  expect(budget(CONVERSATION_TOKEN_LIMIT)).toMatchObject({ near: true, reached: true });
  expect(conversationTokenBudget([])).toMatchObject({ total: 0, near: false, reached: false });
});
