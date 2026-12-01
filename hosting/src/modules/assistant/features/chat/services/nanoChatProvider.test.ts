import { afterEach, expect, it, vi } from 'vitest';
import { createNanoChatProvider } from './nanoChatProvider';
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
