import { expect, it, vi } from 'vitest';
import { createAssistantRuns } from './assistantRuns';
import type { ConversationRunOptions } from './runConversation';

const options: ConversationRunOptions = {
  conversation: {
    key: 'chat-a',
    uid: 'user',
    moveId: 'move',
    entries: [],
    messages: [],
    updatedAt: '2026-01-01',
  },
  question: 'Onde guardei o iPhone?',
  forceTools: false,
  readOnly: false,
  providers: [],
  tools: [],
  create: true,
  locale: 'pt-BR',
  rejected: 'Recusado',
  presentError: () => ({ text: 'Erro' }),
  usage: { record: vi.fn(), subscribeMonth: vi.fn() },
  repository: { writeRecords: vi.fn().mockResolvedValue(undefined) },
};

it('survives leaving the route, saves the reply, and clears unread on reopening that conversation', async () => {
  let complete: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    complete = resolve;
  });
  const runs = createAssistantRuns(undefined, async (config, runtime) => {
    await gate;
    runtime.signal.throwIfAborted();
    const entry = { id: 'reply', kind: 'assistant', text: 'Na CX-014.' } as const;
    runtime.update({ ...config.conversation, entries: [entry] });
    runtime.track(config.repository.writeRecords(config.conversation.key, 'turn', [entry], []));
    return true;
  });
  const leave = runs.view('key');
  expect(runs.start('key', options)).toBe(true);
  expect(runs.start('key', options)).toBe(false);
  leave();
  expect(runs.destination()?.conversation.key).toBe('chat-a');
  complete();
  await vi.waitFor(() => expect(runs.read('key')).toMatchObject({ busy: false, unread: true }));
  expect(options.repository.writeRecords).toHaveBeenCalledTimes(1);
  const leaveOther = runs.view('different-key');
  expect(runs.destination()?.unread).toBe(true);
  leaveOther();
  runs.view('key');
  expect(runs.read('key')?.conversation.entries[0]).toMatchObject({ text: 'Na CX-014.' });
  expect(runs.destination()).toBeUndefined();
});

it('does not signal a new answer after cancellation', async () => {
  const runs = createAssistantRuns(
    undefined,
    (_config, { signal }) =>
      new Promise<boolean>((resolve) =>
        signal.addEventListener('abort', () => resolve(false), { once: true }),
      ),
  );
  expect(runs.start('key', options)).toBe(true);
  await Promise.resolve();
  runs.cancel('key');
  await vi.waitFor(() => expect(runs.read('key')).toMatchObject({ busy: false, unread: false }));
});
