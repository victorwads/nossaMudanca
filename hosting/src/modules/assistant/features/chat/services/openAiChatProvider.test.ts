import { afterEach, expect, it, vi } from 'vitest';
import { createOpenAiChatProvider, openAiCacheKey, openAiInput } from './openAiChatProvider';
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
import type { ChatRequest, ChatStreamEvent } from '../models/chatProvider';

async function collect(events: AsyncIterable<ChatStreamEvent>) {
  const collected: ChatStreamEvent[] = [];
  for await (const event of events) collected.push(event);
  return collected;
}

const key = 'sk-fixture-never-real';
const request: ChatRequest = {
  system: 'Stable instructions',
  messages: [{ role: 'user', text: 'Tell me about this move' }],
  tools: [],
};
const answer = {
  type: 'message',
  role: 'assistant',
  content: [{ type: 'output_text', text: 'Encontrei a caixa.', annotations: [] }],
};
const result = (output: object[]) =>
  Response.json({
    object: 'response',
    status: 'completed',
    output,
    usage: { input_tokens: 100, output_tokens: 20, input_tokens_details: { cached_tokens: 30 } },
  });
const limit = (code: string) => Response.json({ error: { message: key, code } }, { status: 429 });
const provider = (tier: 'flex' | 'default' = 'flex') =>
  createOpenAiChatProvider({ apiKey: key, tier }, 'test-scope');
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('posts directly to Responses, preserves tool calls and sends a final answer without executing new tools', async () => {
  const exec = vi.fn().mockResolvedValue({ response: { hits: ['CX-001'] } });
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(
      result([
        {
          type: 'function_call',
          call_id: 'call_box',
          name: 'boxes_search',
          arguments: '{"query":"yellow"}',
        },
      ]),
    )
    .mockResolvedValueOnce(result([answer]));
  vi.stubGlobal('fetch', fetch);
  const onEvent = vi.fn();
  const messages = await runChatTurn({
    providers: [provider()],
    system: request.system,
    messages: request.messages,
    tools: [
      {
        declaration: {
          name: 'boxes_search',
          description: 'Find boxes',
          parameters: { type: 'object' },
        },
        execute: exec,
        needsConfirmation: false,
      },
    ],
    confirm: vi.fn(),
    onEvent,
    maxRounds: 1,
  });
  expect(exec).toHaveBeenCalledExactlyOnceWith({ query: 'yellow' });
  expect(fetch).toHaveBeenCalledTimes(2);
  for (const [url, init] of fetch.mock.calls) {
    expect(url).toBe('https://api.openai.com/v1/responses');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer ' + key);
    if (typeof init?.body !== 'string') throw new Error('No request body');
    const body: unknown = JSON.parse(init.body);
    expect(body).toMatchObject({
      model: 'gpt-6-luna',
      service_tier: 'flex',
      store: false,
      prompt_cache_options: { mode: 'explicit', ttl: '12h' },
    });
    expect(init.body).not.toContain(key);
    expect(init.body).toContain(await openAiCacheKey('test-scope'));
  }
  const body = fetch.mock.calls[1]?.[1]?.body;
  if (typeof body !== 'string') throw new Error('Missing final request');
  const final: unknown = JSON.parse(body);
  expect(final).toMatchObject({ tools: [], tool_choice: 'none' });
  expect(onEvent).toHaveBeenCalledWith({
    type: 'usage',
    usage: { inputTokens: 100, outputTokens: 20, cachedInputTokens: 30 },
    source: { provider: 'openai', model: 'gpt-6-luna' },
  });
  expect(messages.at(-1)).toMatchObject({ text: 'Encontrei a caixa.' });
});

it('pairs local image and tool output with the provider call ID', () => {
  const input = openAiInput({
    ...request,
    messages: [
      {
        role: 'assistant',
        text: '',
        toolCalls: [{ id: 'call_1', name: 'boxes_get_media', args: {} }],
      },
      {
        role: 'tool',
        results: [{ id: 'call_1', name: 'boxes_get_media', response: { ok: true } }],
      },
    ],
    inlineImages: new Map([['call_1', { mimeType: 'image/jpeg', data: 'AAAA' }]]),
  });
  expect(input.slice(1)).toEqual([
    { type: 'function_call', name: 'boxes_get_media', call_id: 'call_1', arguments: '{}' },
    {
      type: 'function_call_output',
      call_id: 'call_1',
      output: [
        { type: 'input_text', text: '{"ok":true}' },
        { type: 'input_image', detail: 'low', image_url: 'data:image/jpeg;base64,AAAA' },
      ],
    },
  ]);
});

it('retries one Flex capacity error on the same tier without revealing the key', async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(limit('resource_unavailable'))
    .mockResolvedValueOnce(result([answer]));
  vi.stubGlobal('fetch', fetch);
  const events = await collect(provider().send(request));
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[0]?.[1]?.body).toBe(fetch.mock.calls[1]?.[1]?.body);
  expect(events.at(-1)).toMatchObject({ type: 'message' });
  fetch.mockResolvedValueOnce(limit('insufficient_quota'));
  await expect(collect(provider().send(request))).rejects.toMatchObject({
    code: 'credits',
    message: 'OpenAI request failed',
  });
  expect(fetch).toHaveBeenCalledTimes(3);
});

it('sends the exact Responses function pair on round two and after restoring a large review', async () => {
  const { listPendingReview, tools } = fixtureTools();
  const functionCall = {
    type: 'function_call',
    id: 'fc_original',
    status: 'completed',
    call_id: 'call_review',
    name: reviewToolName,
    arguments: '{ "moveId": "" }',
  };
  const reasoning = {
    type: 'reasoning',
    id: 'rs_original',
    summary: [],
    encrypted_content: 'fixture-encrypted',
  };
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(result([reasoning, functionCall]))
    .mockResolvedValueOnce(result([answer]))
    .mockResolvedValueOnce(result([answer]));
  vi.stubGlobal('fetch', fetch);
  const run = (messages: ChatRequest['messages']) =>
    runChatTurn({
      providers: [provider()],
      system: request.system,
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
  expect(listPendingReview).toHaveBeenCalledExactlyOnceWith(
    { uid: 'fixture', currentMoveId: 'active-move' },
    { moveId: 'active-move' },
  );
  const expected = [
    reasoning,
    functionCall,
    {
      type: 'function_call_output',
      call_id: functionCall.call_id,
      output: JSON.stringify({ result: reviewFixture }),
    },
  ];
  for (const index of [1, 2]) {
    const body = fetch.mock.calls[index]?.[1]?.body;
    if (typeof body !== 'string') throw new Error('Missing request body');
    const payload = JSON.parse(body) as { input: unknown[] };
    expect(payload.input.slice(5, 8)).toEqual(expected);
  }
});
