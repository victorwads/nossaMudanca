import { afterEach, expect, it, vi } from 'vitest';
import { createNanoChatProvider } from './nanoChatProvider';
import { runChatTurn } from '../models/chatTurn';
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
        value: { callId: 'call_1', name: 'boxes_add_item', arguments: { name: 'Copo' } },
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
          name: 'boxes_add_item',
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
    tools: [{ name: 'boxes_add_item' }],
  });
  expect(confirm).toHaveBeenCalledWith(
    {
      id: 'call_1',
      name: 'boxes_add_item',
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
