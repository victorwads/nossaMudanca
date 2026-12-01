import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ChatEntry } from './chatEntry';
import {
  CONVERSATION_IDLE_LIMIT_MS,
  isConversationClosed,
  lastAssistantReplyAt,
  watchConversationExpiry,
} from './conversationExpiry';

const T0 = Date.parse('2026-03-01T12:00:00.000Z');
const user: ChatEntry = { id: 'u1', kind: 'user', text: 'Onde está o iPhone?' };
const reply = (at?: string): ChatEntry => ({
  id: 'a1',
  kind: 'assistant',
  text: 'Na CX-014.',
  ...(at ? { at } : {}),
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
});
afterEach(() => {
  vi.useRealTimers();
});

it('uses a single 30 minute limit', () => {
  expect(CONVERSATION_IDLE_LIMIT_MS).toBe(30 * 60 * 1000);
});

it('counts from the last reply, not from the first message', () => {
  const entries = [
    { ...user },
    reply(new Date(T0 - 40 * 60_000).toISOString()),
    { ...user, id: 'u2' },
    { ...reply(new Date(T0 - 10 * 60_000).toISOString()), id: 'a2' },
  ];
  expect(lastAssistantReplyAt(entries)).toBe(T0 - 10 * 60_000);
  expect(isConversationClosed(entries, false, T0)).toBe(false);
  expect(isConversationClosed(entries, false, T0 + 20 * 60_000)).toBe(true);
  expect(isConversationClosed(entries, false, T0 + 20 * 60_000 - 1)).toBe(false);
});

it('never closes before the AI answered, nor while a turn is running', () => {
  expect(isConversationClosed([], false, T0 + 99 * 60_000)).toBe(false);
  expect(isConversationClosed([user], false, T0 + 99 * 60_000)).toBe(false);
  const old = [user, reply(new Date(T0 - 99 * 60_000).toISOString())];
  expect(isConversationClosed(old, true, T0)).toBe(false);
  expect(isConversationClosed(old, false, T0)).toBe(true);
});

it('falls back to the entry id time for replies saved without a timestamp', () => {
  const id = `e${(T0 - 60 * 60_000).toString(36)}1`;
  const entries: ChatEntry[] = [user, { id, kind: 'assistant', text: 'Oi' }];
  expect(lastAssistantReplyAt(entries)).toBe(T0 - 60 * 60_000);
  expect(isConversationClosed(entries, false, T0)).toBe(true);
  expect(lastAssistantReplyAt([user, { id: 'x', kind: 'assistant', text: 'Oi' }])).toBeNull();
});

it('notifies exactly when the idle limit passes, with a fake clock', () => {
  const onChange = vi.fn();
  const stop = watchConversationExpiry(T0, onChange);
  vi.advanceTimersByTime(CONVERSATION_IDLE_LIMIT_MS - 1);
  expect(onChange).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(onChange).toHaveBeenCalledTimes(1);
  stop();
});

it('does not schedule anything without a reply or after cleanup', () => {
  const onChange = vi.fn();
  watchConversationExpiry(null, onChange)();
  watchConversationExpiry(T0, onChange)();
  vi.advanceTimersByTime(2 * CONVERSATION_IDLE_LIMIT_MS);
  expect(onChange).not.toHaveBeenCalled();
});

it('rechecks when the tab becomes visible again', () => {
  const doc = new EventTarget();
  vi.stubGlobal('document', doc);
  const onChange = vi.fn();
  const stop = watchConversationExpiry(T0, onChange);
  doc.dispatchEvent(new Event('visibilitychange'));
  expect(onChange).toHaveBeenCalledTimes(1);
  stop();
  doc.dispatchEvent(new Event('visibilitychange'));
  expect(onChange).toHaveBeenCalledTimes(1);
  vi.unstubAllGlobals();
});
