import { afterEach, expect, it, vi } from 'vitest';
import { createNanoChatProvider } from './nanoChatProvider';
import { runChatTurn } from '../models/chatTurn';
import { fragmentRecord, restoreRecords } from './conversationRecords';
import {
  priorDomainActivation,
  fixtureTools,
  followUp,
  reviewFixture,
  reviewQuestion,
  reviewToolName,
} from './toolReplay.fixture';
import type { ChatProviderError, ChatStreamEvent } from '../models/chatProvider';

afterEach(() => vi.unstubAllGlobals());

it('reports completed local classifier usage before the chat falls back to tools', async () => {
  vi.stubGlobal('isSecureContext', true);
  vi.stubGlobal('LanguageModel', {
    availability: () => Promise.resolve('available'),
    create: () =>
      Promise.resolve({
        destroy: vi.fn(),
        prompt: () => Promise.resolve('{"needsTools":true,"answer":""}'),
      }),
  });
  const events: ChatStreamEvent[] = [];
  async function collect() {
    for await (const event of createNanoChatProvider().send({
      system: '',
      messages: [{ role: 'user', text: 'Quantas caixas tenho?' }],
      tools: [],
    }))
      events.push(event);
  }
  await expect(collect()).rejects.toMatchObject<Partial<ChatProviderError>>({
    code: 'requires-tools',
  });
  expect(events).toMatchObject([{ type: 'usage', usage: { estimated: true } }]);
  const event = events[0];
  if (event?.type !== 'usage') throw new Error('Expected usage');
  expect(event.usage.inputTokens).toBeGreaterThan(0);
  expect(event.usage.outputTokens).toBeGreaterThan(0);
});

it('round-trips a native tool call and keeps mutation confirmation in the app', async () => {
  class ToolPart {
    constructor(readonly spec: unknown) {}
  }
  vi.stubGlobal('isSecureContext', true);
  for (const name of [
    'LanguageModelToolCall',
    'LanguageModelToolSuccess',
    'LanguageModelToolError',
  ])
    vi.stubGlobal(name, ToolPart);
  const prompt = vi
    .fn()
    .mockResolvedValueOnce([
      {
        type: 'tool-call',
        value: { callId: 'call_1', name: 'boxes_upsert_item', arguments: { name: 'Copo' } },
      },
    ])
    .mockResolvedValueOnce([{ type: 'text', value: 'Item salvo.' }]);
  const create = vi.fn().mockResolvedValue({ prompt, destroy: vi.fn() });
  vi.stubGlobal('LanguageModel', { availability: vi.fn().mockResolvedValue('available'), create });
  const confirm = vi.fn().mockResolvedValue(true);
  const execute = vi.fn().mockResolvedValue({ response: { ok: true } });
  const result = await runChatTurn({
    providers: [createNanoChatProvider()],
    system: 'Only this move',
    messages: [{ role: 'user', text: 'Adicione Copo' }],
    tools: [
      {
        needsConfirmation: true,
        declaration: {
          name: 'boxes_upsert_item',
          description: 'Add an item',
          parameters: { type: 'object' },
        },
        execute,
      },
    ],
    confirm,
    onEvent: vi.fn(),
    forceTools: true,
  });
  expect(create.mock.calls[0]?.[0]).toMatchObject({
    expectedOutputs: [{ type: 'text' }, { type: 'tool-call' }],
    tools: [{ name: 'boxes_upsert_item' }],
  });
  expect(confirm).toHaveBeenCalledWith(
    {
      id: 'call_1',
      name: 'boxes_upsert_item',
      args: { name: 'Copo' },
    },
    expect.any(AbortSignal),
  );
  expect(execute).toHaveBeenCalledExactlyOnceWith({ name: 'Copo' });
  expect(prompt.mock.calls[1]?.[0]).toMatchObject([
    expect.anything(),
    { role: 'assistant', content: [{ type: 'tool-call' }] },
    { role: 'user', content: [{ type: 'tool-response', value: { spec: { callId: 'call_1' } } }] },
  ]);
  expect(result.at(-1)).toMatchObject({ text: 'Item salvo.' });
});

it('replays the current review to Nano and advises refetching when an older turn does not fit', async () => {
  class NativePart {
    constructor(readonly spec: unknown) {}
  }
  vi.stubGlobal('isSecureContext', true);
  for (const name of [
    'LanguageModelToolCall',
    'LanguageModelToolSuccess',
    'LanguageModelToolError',
  ])
    vi.stubGlobal(name, NativePart);
  const prompt = vi
    .fn()
    .mockResolvedValueOnce([
      {
        type: 'tool-call',
        value: { callId: 'review-native', name: reviewToolName, arguments: {} },
      },
    ])
    .mockResolvedValue([{ type: 'text', value: 'Conferi as caixas.' }]);
  const create = vi.fn().mockResolvedValue({ prompt, destroy: vi.fn() });
  vi.stubGlobal('LanguageModel', { availability: vi.fn().mockResolvedValue('available'), create });
  const { listPendingReview, tools } = fixtureTools();
  const run = (messages: Parameters<typeof runChatTurn>[0]['messages']) =>
    runChatTurn({
      providers: [createNanoChatProvider()],
      system: '',
      messages,
      tools,
      confirm: vi.fn(),
      onEvent: vi.fn(),
      optimizeContext: true,
    });
  const transcript = await run([...priorDomainActivation, reviewQuestion]);
  const restored = restoreRecords(
    transcript.flatMap((message, i) => fragmentRecord('turn', 'message', i, message)),
  );
  await run([...restored.messages, followUp]);
  expect(listPendingReview).toHaveBeenCalledOnce();
  const thirdOptions: unknown = create.mock.calls[2]?.[0];
  expect(thirdOptions).toMatchObject({ initialPrompts: [{ role: 'system' }] });
  expect(JSON.stringify(thirdOptions)).toContain('Earlier turns may exist');
  expect(prompt.mock.calls[2]?.[0]).toEqual([
    { role: 'user', content: [{ type: 'text', value: followUp.text }] },
  ]);
  for (const index of [1]) {
    const input: unknown = prompt.mock.calls[index]?.[0];
    expect(input).toEqual(
      expect.arrayContaining([
        {
          role: 'assistant',
          content: [
            {
              type: 'tool-call',
              value: new NativePart({
                callId: 'review-native',
                name: reviewToolName,
                arguments: {},
              }),
            },
          ],
        },
        {
          role: 'user',
          content: [
            {
              type: 'tool-response',
              value: new NativePart({
                callId: 'review-native',
                name: reviewToolName,
                result: [{ type: 'object', value: { result: reviewFixture } }],
              }),
            },
          ],
        },
      ]),
    );
  }
});
