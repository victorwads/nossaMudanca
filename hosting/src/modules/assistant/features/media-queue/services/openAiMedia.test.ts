import { afterEach, expect, it, vi } from 'vitest';
import { analyzePhotoWithOpenAi, openAiAudioExtension, transcribeWithOpenAi } from './openAiMedia';

const key = 'sk-fixture-never-real';
const signal = new AbortController().signal;
const urlOf = (input: string | URL | Request) =>
  typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
const jsonBody = (init: RequestInit | undefined) =>
  JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as {
    input: { content: Record<string, string>[] }[];
  } & Record<string, unknown>;
afterEach(() => vi.unstubAllGlobals());

const photoResponse = () =>
  Response.json({
    object: 'response',
    status: 'completed',
    output: [
      {
        type: 'message',
        role: 'assistant',
        content: [{ type: 'output_text', text: '{"description":"Caixa","extractedText":""}' }],
      },
    ],
    usage: { input_tokens: 1182, output_tokens: 93, input_tokens_details: { cached_tokens: 100 } },
  });

it('sends the photo as an image input on the chosen model and tier, with structured output', async () => {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValueOnce(photoResponse());
  vi.stubGlobal('fetch', fetch);
  const onUsage = vi.fn();
  const raw = await analyzePhotoWithOpenAi(
    { apiKey: key, tier: 'flex', model: 'gpt-6.1-luna' },
    new Blob(['jpeg'], { type: 'image/jpeg' }),
    'Describe it',
    signal,
    onUsage,
  );
  expect(raw).toContain('Caixa');
  const [url, init] = fetch.mock.calls[0]!;
  expect(urlOf(url)).toBe('https://api.openai.com/v1/responses');
  const body = jsonBody(init);
  expect(body).toMatchObject({
    model: 'gpt-6.1-luna',
    service_tier: 'flex',
    store: false,
    text: { format: { type: 'json_schema', strict: true } },
  });
  expect(body.input[0]?.content[1]).toMatchObject({ type: 'input_image', detail: 'high' });
  expect(body.input[0]?.content[1]?.image_url).toMatch(/^data:image\/jpeg;base64,/);
  expect(onUsage).toHaveBeenCalledExactlyOnceWith({
    provider: 'openai',
    model: 'gpt-6.1-luna',
    inputTokens: 1182,
    cachedInputTokens: 100,
    outputTokens: 93,
  });
});

it('uses the default model when none was chosen and reports failures without the key', async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(photoResponse())
    .mockResolvedValueOnce(
      Response.json({ error: { message: key, code: 'invalid_api_key' } }, { status: 401 }),
    )
    .mockResolvedValueOnce(
      Response.json({ error: { message: key, code: 'insufficient_quota' } }, { status: 429 }),
    );
  vi.stubGlobal('fetch', fetch);
  const config = { apiKey: key, tier: 'default' } as const;
  const image = new Blob(['jpeg'], { type: 'image/jpeg' });
  await analyzePhotoWithOpenAi(config, image, 'x', signal);
  expect(jsonBody(fetch.mock.calls[0]?.[1])).toMatchObject({
    model: 'gpt-6-luna',
    service_tier: 'default',
  });
  const failure = await analyzePhotoWithOpenAi(config, image, 'x', signal).then(
    () => new Error('Expected a failure'),
    (error: unknown) => error as Error,
  );
  expect(failure).toMatchObject({ name: 'MediaProcessingError', reason: 'cloud' });
  expect(JSON.stringify([failure.message, (failure.cause as Error).message])).not.toContain(key);
  expect((failure.cause as Error).message).toBe('OpenAI request failed (401 invalid_api_key)');
  await expect(analyzePhotoWithOpenAi(config, image, 'x', signal)).rejects.toMatchObject({
    reason: 'quota',
  });
});

it('picks the transcription model, not the chat model, and records the billed seconds', async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockImplementation(() =>
      Promise.resolve(
        Response.json({ text: ' Caixa de panelas ', usage: { type: 'duration', seconds: 4 } }),
      ),
    );
  vi.stubGlobal('fetch', fetch);
  const onUsage = vi.fn();
  await expect(
    transcribeWithOpenAi(
      { apiKey: key, tier: 'flex', model: 'gpt-6-luna' },
      new Blob(['audio'], { type: 'audio/webm;codecs=opus' }),
      signal,
      onUsage,
    ),
  ).resolves.toBe('Caixa de panelas');
  // The SDK probes fetch with a data: URL before it uploads a form.
  const [url, init] = fetch.mock.calls.find(([target]) => urlOf(target).startsWith('https:'))!;
  expect(urlOf(url)).toBe('https://api.openai.com/v1/audio/transcriptions');
  const form = init?.body as FormData;
  expect(form.get('model')).toBe('gpt-transcribe');
  expect((form.get('file') as File).name).toBe('recording.webm');
  expect(onUsage).toHaveBeenCalledExactlyOnceWith({
    provider: 'openai',
    model: 'gpt-transcribe',
    inputTokens: 0,
    outputTokens: 0,
    audioSeconds: 4,
  });
});

it('refuses containers the endpoint does not accept before sending anything', async () => {
  const fetch = vi.fn<typeof globalThis.fetch>();
  vi.stubGlobal('fetch', fetch);
  await expect(
    transcribeWithOpenAi(
      { apiKey: key, tier: 'flex' },
      new Blob(['x'], { type: 'audio/3gpp' }),
      signal,
    ),
  ).rejects.toMatchObject({ reason: 'decode' });
  expect(fetch).not.toHaveBeenCalled();
  expect(openAiAudioExtension('audio/mp4')).toBe('m4a');
  expect(openAiAudioExtension('audio/ogg;codecs=opus')).toBe('ogg');
  expect(openAiAudioExtension('audio/x-caf')).toBeNull();
});
