import { deleteApp, initializeApp } from 'firebase/app';
import type * as AppCheck from 'firebase/app-check';
import { afterAll, afterEach, expect, it, vi } from 'vitest';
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
const user = { role: 'user' as const, text: 'Confira a caixinha amarela.' };
const tool = {
  declaration: {
    name,
    description: 'Search boxes',
    parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
  },
  readOnly: true,
  needsConfirmation: false,
};

const sse = (part: object, usageMetadata?: Record<string, number>) =>
  new Response(
    `data: ${JSON.stringify({ candidates: [{ content: { role: 'model', parts: [part] }, finishReason: 'STOP' }], usageMetadata })}\n\n`,
    { headers: { 'Content-Type': 'text/event-stream' } },
  );
const exceeded = () =>
  Response.json({ error: { message: 'Spend cap breached for project 123' } }, { status: 403 });

it('sends the tool history to Google AI', async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(sse(call))
    .mockResolvedValueOnce(
      sse(
        { text: message },
        {
          promptTokenCount: 5000,
          cachedContentTokenCount: 4200,
          candidatesTokenCount: 25,
          thoughtsTokenCount: 15,
        },
      ),
    );
  vi.stubGlobal('fetch', fetch);
  const execute = vi.fn().mockResolvedValue({ response });
  const onEvent = vi.fn();
  const messages = await runChatTurn({
    providers: [createFirebaseAiChatProvider(app)],
    system: '',
    messages: [user],
    tools: [{ ...tool, execute }],
    confirm: vi.fn(),
    onEvent,
  });
  expect(execute).toHaveBeenCalledExactlyOnceWith(args);
  expect(fetch).toHaveBeenCalledTimes(2);
  const [url, request] = fetch.mock.calls[1] ?? [];
  if (typeof url !== 'string' || typeof request?.body !== 'string')
    throw new Error('Expected Firebase SDK string URL and JSON request');
  expect(url).toContain('/projects/demo-chat/models/');
  expect(url).not.toContain('/locations/');
  const payload: unknown = JSON.parse(request.body);
  expect(payload).toMatchObject({
    contents: [
      { role: 'user' },
      { role: 'model', parts: [call] },
      { role: 'user', parts: [{ functionResponse: { id: callId, name, response } }] },
    ],
  });
  expect(onEvent).toHaveBeenCalledWith({
    type: 'usage',
    usage: { inputTokens: 5000, outputTokens: 40, cachedInputTokens: 4200 },
    source: { provider: 'google-ai-studio', model: 'gemini-3.8-flash' },
  });
  expect(messages.at(-1)).toMatchObject({
    text: message,
    source: { provider: 'google-ai-studio' },
  });
});

it('reports a Google AI spending cap without retrying another cloud provider', async () => {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(exceeded());
  vi.stubGlobal('fetch', fetch);
  await expect(
    runChatTurn({
      providers: [createFirebaseAiChatProvider(app)],
      system: '',
      messages: [user],
      tools: [],
      confirm: vi.fn(),
      onEvent: vi.fn(),
    }),
  ).rejects.toMatchObject({
    failures: [{ provider: 'google-ai-studio', error: { code: 'spend-cap' } }],
  });
  expect(fetch).toHaveBeenCalledOnce();
});

it('sends the complete review payload on round two and after restoring the prior turn', async () => {
  const { listPendingReview, tools } = fixtureTools();
  const reviewCall = {
    functionCall: { id: 'review-native', name: reviewToolName, args: { moveId: '' } },
    thoughtSignature,
  };
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(sse(reviewCall))
    .mockResolvedValueOnce(sse({ text: message }))
    .mockResolvedValueOnce(sse({ text: message }));
  vi.stubGlobal('fetch', fetch);
  const run = (messages: Parameters<typeof runChatTurn>[0]['messages']) =>
    runChatTurn({
      providers: [createFirebaseAiChatProvider(app)],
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
  for (const index of [1, 2]) {
    const body = fetch.mock.calls[index]?.[1]?.body;
    if (typeof body !== 'string') throw new Error('Missing request body');
    const payload = JSON.parse(body) as { contents: unknown[] };
    expect(payload.contents.slice(4, 6)).toMatchObject([
      { role: 'model', parts: [reviewCall] },
      {
        role: 'user',
        parts: [
          {
            functionResponse: {
              id: 'review-native',
              name: reviewToolName,
              response: { result: reviewFixture },
            },
          },
        ],
      },
    ]);
  }
});
