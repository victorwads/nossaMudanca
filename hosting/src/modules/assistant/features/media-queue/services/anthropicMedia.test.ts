import { afterEach, expect, it, vi } from 'vitest';
import { analyzePhotoWithAnthropic } from './anthropicMedia';

const key = 'sk-ant-fixture-never-real';
const signal = new AbortController().signal;
const image = new Blob(['jpeg'], { type: 'image/jpeg' });
afterEach(() => vi.unstubAllGlobals());

const answer = () =>
  Response.json({
    content: [
      {
        type: 'tool_use',
        id: 't',
        name: 'report_photo',
        input: { description: 'Caixa', extractedText: 'CX-1' },
      },
    ],
    usage: { input_tokens: 30, cache_read_input_tokens: 0, output_tokens: 20 },
  });

it('sends the photo as an image block and reads the forced tool call as the structured answer', async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockImplementation(() => Promise.resolve(answer()));
  vi.stubGlobal('fetch', fetch);
  const onUsage = vi.fn();
  const raw = await analyzePhotoWithAnthropic(
    { apiKey: key, model: 'claude-haiku-5-5' },
    image,
    'Describe it',
    signal,
    onUsage,
  );
  expect(JSON.parse(raw)).toEqual({ description: 'Caixa', extractedText: 'CX-1' });
  const [url, init] = fetch.mock.calls[0]!;
  expect(url).toBe('https://api.anthropic.com/v1/messages');
  expect(init?.headers).toMatchObject({ 'anthropic-dangerous-direct-browser-access': 'true' });
  const body = JSON.parse(init?.body as string) as {
    model: string;
    tool_choice: unknown;
    messages: { content: unknown[] }[];
  };
  expect(body).toMatchObject({
    model: 'claude-haiku-5-5',
    tool_choice: { type: 'tool', name: 'report_photo' },
  });
  expect(body.messages[0]?.content[0]).toMatchObject({
    type: 'image',
    source: { type: 'base64', media_type: 'image/jpeg' },
  });
  expect(onUsage).toHaveBeenCalledExactlyOnceWith({
    provider: 'anthropic',
    model: 'claude-haiku-5-5',
    inputTokens: 30,
    cachedInputTokens: 0,
    outputTokens: 20,
  });
});

it('classifies failures without exposing the key', async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockImplementationOnce(() =>
      Promise.resolve(
        Response.json({ error: { type: 'authentication_error', message: key } }, { status: 401 }),
      ),
    )
    .mockImplementationOnce(() =>
      Promise.resolve(
        Response.json({ error: { type: 'rate_limit_error', message: 'x' } }, { status: 429 }),
      ),
    )
    .mockImplementationOnce(() =>
      Promise.resolve(Response.json({ content: [{ type: 'text', text: 'hi' }] })),
    );
  vi.stubGlobal('fetch', fetch);
  const config = { apiKey: key };
  const auth = await analyzePhotoWithAnthropic(config, image, 'x', signal).then(
    () => new Error('Expected a failure'),
    (error: unknown) => error as Error,
  );
  expect(auth).toMatchObject({ reason: 'cloud' });
  expect(JSON.stringify([auth.message, (auth.cause as Error).message])).not.toContain(key);
  await expect(analyzePhotoWithAnthropic(config, image, 'x', signal)).rejects.toMatchObject({
    reason: 'quota',
  });
  await expect(analyzePhotoWithAnthropic(config, image, 'x', signal)).rejects.toMatchObject({
    reason: 'invalidResponse',
  });
});
