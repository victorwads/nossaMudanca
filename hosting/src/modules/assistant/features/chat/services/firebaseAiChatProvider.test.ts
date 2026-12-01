import { deleteApp, initializeApp } from 'firebase/app';
import type * as AppCheck from 'firebase/app-check';
import { afterAll, afterEach, expect, it, vi } from 'vitest';
import { runChatTurn } from '../models/chatTurn';
import { createFirebaseAiChatProvider } from './firebaseAiChatProvider';

// Use the real Firebase AI Logic transport; intercept fetch so tests never contact Google.
vi.mock('firebase/app-check', async (importOriginal) => ({
  ...(await importOriginal<typeof AppCheck>()),
  initializeAppCheck: vi.fn(),
}));
const app = initializeApp(
  { projectId: 'demo-chat', apiKey: 'test-key', appId: '1:123:web:test' },
  'cloud-chat-provider-test',
);
afterEach(() => vi.unstubAllGlobals());
afterAll(() => deleteApp(app));

const name = 'boxes_search';
const args = { query: 'caixinha amarela' };
const callId = 'native-call-id';
const thoughtSignature = 'c2ln';
const call = { functionCall: { id: callId, name, args }, thoughtSignature };
const message = 'Na caixa CX-001.';
const response = { result: { hits: [{ boxCode: 'CX-001' }] } };
const user = { role: 'user' as const, text: 'Onde está a caixinha amarela?' };
const tool = {
  declaration: {
    name,
    description: 'Search boxes',
    parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
  },
  readOnly: true,
  needsConfirmation: false,
};

const sse = (part: object) =>
  new Response(
    `data: ${JSON.stringify({ candidates: [{ content: { role: 'model', parts: [part] }, finishReason: 'STOP' }] })}\n\n`,
    { headers: { 'Content-Type': 'text/event-stream' } },
  );
const exceeded = () =>
  Response.json({ error: { message: 'Spend cap breached for project 123' } }, { status: 403 });

it.each(['google-ai-studio', 'google-vertex'] as const)(
  'sends function responses as user with %s',
  async (provider) => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(sse(call))
      .mockResolvedValueOnce(sse({ text: message }));
    vi.stubGlobal('fetch', fetch);
    const execute = vi.fn().mockResolvedValue({ response });
    const messages = await runChatTurn({
      providers: [createFirebaseAiChatProvider(app, provider)],
      system: '',
      messages: [user],
      tools: [{ ...tool, execute }],
      confirm: vi.fn(),
      onEvent: vi.fn(),
    });
    expect(execute).toHaveBeenCalledExactlyOnceWith(args);
    expect(fetch).toHaveBeenCalledTimes(2);
    const [url, request] = fetch.mock.calls[1] ?? [];
    if (typeof url !== 'string' || typeof request?.body !== 'string')
      throw new Error('Expected Firebase SDK string URL and JSON request');
    expect(url).toContain(
      provider === 'google-vertex' ? '/locations/global/' : '/projects/demo-chat/models/',
    );
    const payload: unknown = JSON.parse(request.body);
    expect(payload).toMatchObject({
      contents: [
        { role: 'user' },
        { role: 'model', parts: [call] },
        { role: 'user', parts: [{ functionResponse: { id: callId, name, response } }] },
      ],
    });
    expect(messages.at(-1)).toMatchObject({ text: message, source: { provider } });
  },
);

it('classifies a Vertex spending cap and allows an already authorized AI Studio fallback', async () => {
  const run = (fallback: boolean) =>
    runChatTurn({
      providers: [
        createFirebaseAiChatProvider(app, 'google-vertex'),
        ...(fallback ? [createFirebaseAiChatProvider(app, 'google-ai-studio')] : []),
      ],
      system: '',
      messages: [user],
      tools: [],
      confirm: vi.fn(),
      onEvent: vi.fn(),
    });
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(exceeded())
    .mockResolvedValueOnce(exceeded())
    .mockResolvedValueOnce(sse({ text: message }));
  vi.stubGlobal('fetch', fetch);
  await expect(run(false)).rejects.toMatchObject({
    failures: [{ provider: 'google-vertex', error: { code: 'spend-cap' } }],
  });
  expect(fetch).toHaveBeenCalledOnce();
  const messages = await run(true);
  expect(messages.at(-1)).toMatchObject({
    text: message,
    source: { provider: 'google-ai-studio' },
  });
  expect(fetch).toHaveBeenCalledTimes(3);
});
