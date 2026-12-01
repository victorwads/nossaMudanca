import { afterEach, expect, it, vi } from 'vitest';
import { anthropicMessages, createAnthropicChatProvider } from './anthropicChatProvider';
import {
  ChatProviderError,
  type ChatMessage,
  type ChatRequest,
  type ChatStreamEvent,
} from '../models/chatProvider';

const key = 'sk-ant-fixture-never-real';
const signal = new AbortController().signal;
const request = (extra: Partial<ChatRequest> = {}): ChatRequest => ({
  system: 'Stable instructions',
  messages: [{ role: 'user', text: 'Where are my plates?' }],
  tools: [],
  signal,
  ...extra,
});
const tool = {
  name: 'boxes_search',
  description: 'Search boxes',
  parameters: { type: 'object', properties: { query: { type: 'string' } } },
};
const reply = (content: object[], extra: object = {}) =>
  Response.json({
    type: 'message',
    role: 'assistant',
    content,
    stop_reason: 'end_turn',
    usage: {
      input_tokens: 20,
      cache_read_input_tokens: 70,
      cache_creation_input_tokens: 10,
      output_tokens: 15,
    },
    ...extra,
  });
const fail = (status: number, type: string, message: string) =>
  Response.json({ type: 'error', error: { type, message } }, { status });
async function collect(events: AsyncIterable<ChatStreamEvent>) {
  const collected: ChatStreamEvent[] = [];
  for await (const event of events) collected.push(event);
  return collected;
}
interface SentBody {
  model?: string;
  messages: unknown[];
  tools?: unknown[];
  tool_choice?: unknown;
  cache_control?: unknown;
  system?: string;
}
const body = (fetch: ReturnType<typeof vi.fn>, call = 0) =>
  JSON.parse((fetch.mock.calls[call] as [string, { body: string }])[1].body) as SentBody;
const stub = (...responses: (() => Response)[]) => {
  const fetch = vi.fn<typeof globalThis.fetch>();
  for (const next of responses) fetch.mockImplementationOnce(() => Promise.resolve(next()));
  vi.stubGlobal('fetch', fetch);
  return fetch;
};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('calls the Messages API directly from the browser with the official opt-in header and prompt caching', async () => {
  const fetch = stub(() => reply([{ type: 'text', text: 'Estão na CX-001.' }]));
  const events = await collect(
    createAnthropicChatProvider({ apiKey: key, model: 'claude-haiku-5-5' }).send(request()),
  );
  const [url, init] = fetch.mock.calls[0]!;
  expect(url).toBe('https://api.anthropic.com/v1/messages');
  expect(init?.headers).toMatchObject({
    'x-api-key': key,
    'anthropic-dangerous-direct-browser-access': 'true',
    'anthropic-version': '2026-10-21',
  });
  expect(init).toMatchObject({ redirect: 'error', cache: 'no-store' });
  expect(body(fetch)).toMatchObject({
    model: 'claude-haiku-5-5',
    cache_control: { type: 'ephemeral' },
    system: 'Stable instructions',
    messages: [{ role: 'user', content: 'Where are my plates?' }],
  });
  expect(body(fetch)).not.toHaveProperty('temperature');
  // Uncached, cached and cache-write input are summed like the other providers report it.
  expect(events[0]).toEqual({
    type: 'usage',
    usage: { inputTokens: 100, cachedInputTokens: 70, outputTokens: 15 },
  });
  expect(events[1]).toMatchObject({
    type: 'message',
    message: { role: 'assistant', text: 'Estão na CX-001.', toolCalls: [] },
  });
});

it('uses the default Haiku and replays tool use with the same contract as the other providers', async () => {
  const content = [
    { type: 'thinking', thinking: '', signature: 'sig' },
    { type: 'tool_use', id: 'toolu_1', name: 'boxes_search', input: { query: 'plates' } },
  ];
  const fetch = stub(
    () => reply(content, { stop_reason: 'tool_use' }),
    () => reply([{ type: 'text', text: 'CX-001' }]),
  );
  const provider = createAnthropicChatProvider({ apiKey: key });
  expect(provider.model).toBe('claude-haiku-5-5');
  const first = await collect(provider.send(request({ tools: [tool] })));
  expect(body(fetch)).toMatchObject({
    tools: [{ name: 'boxes_search', description: 'Search boxes', input_schema: tool.parameters }],
    tool_choice: { type: 'auto' },
  });
  const message = (first.at(-1) as Extract<ChatStreamEvent, { type: 'message' }>).message;
  expect(message.toolCalls).toEqual([
    { id: 'toolu_1', name: 'boxes_search', args: { query: 'plates' } },
  ]);
  expect(message.raw).toEqual({ content });
  const assistant = {
    ...message,
    source: { provider: 'anthropic', model: provider.model },
  } as const;
  await collect(
    provider.send(
      request({
        tools: [tool],
        messages: [
          { role: 'user', text: 'Where are my plates?' },
          assistant,
          {
            role: 'tool',
            results: [{ id: 'toolu_1', name: 'boxes_search', response: { hits: ['CX-001'] } }],
          },
        ],
      }),
    ),
  );
  expect(body(fetch, 1).messages).toEqual([
    { role: 'user', content: 'Where are my plates?' },
    { role: 'assistant', content },
    {
      role: 'user',
      content: [
        {
          type: 'tool_result',
          tool_use_id: 'toolu_1',
          content: JSON.stringify({ hits: ['CX-001'] }),
        },
      ],
    },
  ]);
});

it('rebuilds turns from other providers, keeps images in tool results and forces tools on demand', () => {
  const messages = anthropicMessages({
    messages: [
      { role: 'user', text: 'Hi', appContext: 'ctx' },
      {
        role: 'assistant',
        text: '',
        toolCalls: [{ id: 'call:with spaces', name: 'boxes_search', args: {} }],
        source: { provider: 'openai', model: 'gpt-6-luna' },
        raw: { output: [] },
      },
      {
        role: 'tool',
        results: [{ id: 'call:with spaces', name: 'boxes_search', response: { ok: true } }],
      },
    ],
    inlineImages: new Map([['call:with spaces', { mimeType: 'image/jpeg', data: 'AAAA' }]]),
  });
  expect(messages[0]).toEqual({ role: 'user', content: 'Hi\nctx' });
  expect(messages[1]).toEqual({
    role: 'assistant',
    content: [{ type: 'tool_use', id: 'call_with_spaces', name: 'boxes_search', input: {} }],
  });
  expect(messages[2]).toMatchObject({
    content: [
      {
        tool_use_id: 'call_with_spaces',
        content: [
          { type: 'text', text: '{"ok":true}' },
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AAAA' } },
        ],
      },
    ],
  });
});

it('declares the tools from the history and forbids new calls on the final answer', async () => {
  const fetch = stub(() => reply([{ type: 'text', text: 'Pronto.' }]));
  await collect(
    createAnthropicChatProvider({ apiKey: key }).send(
      request({
        finalAnswer: true,
        messages: [
          { role: 'user', text: 'q' },
          {
            role: 'assistant',
            text: '',
            toolCalls: [{ id: 'a', name: 'boxes_search', args: {} }],
          },
          { role: 'tool', results: [{ id: 'a', name: 'boxes_search', response: {} }] },
        ],
      }),
    ),
  );
  expect(body(fetch)).toMatchObject({
    tools: [{ name: 'boxes_search' }],
    tool_choice: { type: 'none' },
  });
  const forced = stub(() => reply([{ type: 'text', text: 'x' }]));
  await collect(
    createAnthropicChatProvider({ apiKey: key }).send(request({ tools: [tool], forceTools: true })),
  );
  expect(body(forced).tool_choice).toEqual({ type: 'any' });
});

it('drops stale thinking and retries once when the API says it is bound to another conversation', async () => {
  const fetch = stub(
    () => fail(400, 'invalid_request_error', 'The block is bound to a different conversation: x'),
    () => reply([{ type: 'text', text: 'ok' }]),
  );
  const history: ChatMessage[] = [
    { role: 'user', text: 'q' },
    {
      role: 'assistant',
      text: '',
      toolCalls: [{ id: 'toolu_1', name: 'boxes_search', args: {} }],
      source: { provider: 'anthropic', model: 'claude-haiku-5-5' },
      raw: {
        content: [
          { type: 'thinking', thinking: '', signature: 's' },
          { type: 'tool_use', id: 'toolu_1', name: 'boxes_search', input: {} },
        ],
      },
    },
    { role: 'tool', results: [{ id: 'toolu_1', name: 'boxes_search', response: {} }] },
  ];
  const events = await collect(
    createAnthropicChatProvider({ apiKey: key }).send(
      request({ tools: [tool], messages: history }),
    ),
  );
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(JSON.stringify(body(fetch, 0).messages)).toContain('thinking');
  expect(JSON.stringify(body(fetch, 1).messages)).not.toContain('"thinking"');
  expect(events.at(-1)).toMatchObject({ message: { text: 'ok' } });
});

it('maps failures to safe provider errors that never contain the key or the response body', async () => {
  const cases: [Response, string][] = [
    [fail(401, 'authentication_error', key), 'anthropic-key'],
    [fail(429, 'rate_limit_error', 'slow down'), 'quota'],
    [fail(400, 'invalid_request_error', 'Your credit balance is too low'), 'credits'],
    [
      fail(401, 'authentication_error', 'CORS requests are not allowed for this Organization'),
      'unavailable',
    ],
    [reply([{ type: 'text', text: '' }], { stop_reason: 'refusal' }), 'unavailable'],
  ];
  for (const [response, code] of cases) {
    stub(() => response);
    const error = await collect(createAnthropicChatProvider({ apiKey: key }).send(request())).catch(
      (cause: unknown) => cause,
    );
    expect(error).toBeInstanceOf(ChatProviderError);
    expect(error).toMatchObject({ code });
    const { message, info } = error as ChatProviderError;
    expect(JSON.stringify([message, info])).not.toContain(key);
  }
  const cors = await (async () => {
    stub(() =>
      fail(401, 'authentication_error', 'CORS requests are not allowed for this Organization'),
    );
    return collect(createAnthropicChatProvider({ apiKey: key }).send(request())).catch(
      (cause: unknown) => cause as ChatProviderError,
    );
  })();
  expect(cors).toMatchObject({ info: { status: 401, detail: 'cors' } });
  await expect(
    collect(createAnthropicChatProvider({ apiKey: '' }).send(request())),
  ).rejects.toMatchObject({ code: 'anthropic-key' });
});

it('retries one overloaded response and then reports it as unavailable', async () => {
  vi.useFakeTimers();
  const fetch = stub(
    () => fail(529, 'overloaded_error', 'busy'),
    () => reply([{ type: 'text', text: 'ok' }]),
  );
  const pending = collect(createAnthropicChatProvider({ apiKey: key }).send(request()));
  await vi.advanceTimersByTimeAsync(600);
  expect((await pending).at(-1)).toMatchObject({ message: { text: 'ok' } });
  expect(fetch).toHaveBeenCalledTimes(2);
});
