import type { FirebaseApp } from 'firebase/app';
import { afterEach, expect, it, vi } from 'vitest';
import { generateMediaInCloud } from '../../media-queue/services/cloudMediaModel';
import type { MediaContext, MediaEngine } from '../../media-queue/services/mediaEngines';
import { transcribeWithOpenAi } from '../../media-queue/services/openAiMedia';
import { promptNanoMedia } from '../../nano/services/nanoModel';
import { audioTranscriptionPatch } from './localAudioRepository';
import { audioChunks, wavBytes } from './prepareAudio';
import { transcribeAudio } from './transcribeAudio';

vi.mock('../../media-queue/services/cloudMediaModel', () => ({
  CLOUD_MEDIA_MODEL: 'google-test',
  CLOUD_MEDIA_PROVIDER: 'google-ai-studio',
  generateMediaInCloud: vi.fn(),
}));
vi.mock('../../media-queue/services/openAiMedia', () => ({
  OPENAI_TRANSCRIBE_MODEL: 'gpt-transcribe',
  OPENAI_TRANSCRIBE_MAX_BYTES: 1000,
  openAiAudioExtension: (type: string) => (type.includes('webm') ? 'webm' : null),
  transcribeWithOpenAi: vi.fn(),
}));
vi.mock('../../nano/services/nanoModel', () => ({
  NANO_MODEL: 'gemini-nano',
  NANO_PROVIDER: 'gemini-nano-local',
  NanoUnavailableError: Error,
  promptNanoMedia: vi.fn(),
}));

class MockBuffer {
  readonly length: number;
  readonly sampleRate: number;
  readonly numberOfChannels: number;
  readonly samples: Float32Array[];
  constructor(options: AudioBufferOptions) {
    this.length = options.length;
    this.sampleRate = options.sampleRate;
    this.numberOfChannels = options.numberOfChannels ?? 1;
    this.samples = Array.from(
      { length: this.numberOfChannels },
      () => new Float32Array(this.length),
    );
  }
  getChannelData(channel: number) {
    return this.samples[channel]!;
  }
}

const source = new MockBuffer({ length: 41, sampleRate: 2, numberOfChannels: 2 });
const signal = new AbortController().signal;
const blob = new Blob(['test'], { type: 'audio/webm' });
const openAi = { apiKey: 'fixture-key', tier: 'flex', model: 'gpt-6-luna' } as const;
const context = (order: MediaEngine[], onUsage = vi.fn()): MediaContext => ({
  app: {} as FirebaseApp,
  language: 'pt-BR',
  order,
  openAi,
  anthropic: null,
  onUsage,
});
function setup() {
  vi.stubGlobal('AudioBuffer', MockBuffer);
  const decode = vi.fn().mockResolvedValue(source);
  vi.stubGlobal(
    'OfflineAudioContext',
    class {
      decodeAudioData = decode;
    },
  );
  return decode;
}
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it('mixes audio to mono, segments without losing samples and encodes valid PCM WAV', () => {
  setup();
  source.getChannelData(0)[0] = 1;
  source.getChannelData(1)[0] = 0;
  const chunks = [...audioChunks(source as unknown as AudioBuffer)];
  expect(chunks.map((chunk) => chunk.length)).toEqual([40, 1]);
  const first = chunks[0]!;
  expect(first.getChannelData(0)[0]).toBe(0.5);
  const wav = wavBytes(first);
  expect(new TextDecoder().decode(wav.subarray(0, 4))).toBe('RIFF');
  expect(new DataView(wav.buffer).getUint16(22, true)).toBe(1);
  expect(new DataView(wav.buffer).getUint32(40, true)).toBe(80);
});

it('transcribes chunks in order locally with no cloud request', async () => {
  const decode = setup();
  vi.mocked(promptNanoMedia)
    .mockResolvedValueOnce('{"transcript":"Primeiro"}')
    .mockResolvedValueOnce('{"transcript":"Segundo"}');
  await expect(transcribeAudio(blob, context(['gemini-nano-local']), signal)).resolves.toEqual({
    transcript: 'Primeiro\nSegundo',
    models: ['gemini-nano'],
  });
  expect(decode).toHaveBeenCalledOnce();
  expect(promptNanoMedia).toHaveBeenCalledTimes(2);
  expect(vi.mocked(promptNanoMedia).mock.calls[0]?.[0]).toMatchObject({ type: 'audio' });
  expect(generateMediaInCloud).not.toHaveBeenCalled();
  expect(transcribeWithOpenAi).not.toHaveBeenCalled();
});

it('fails without a cloud request when the order has only the device model', async () => {
  setup();
  vi.mocked(promptNanoMedia).mockRejectedValueOnce(
    new DOMException('No model', 'NotSupportedError'),
  );
  await expect(transcribeAudio(blob, context(['gemini-nano-local']), signal)).rejects.toThrow();
  expect(generateMediaInCloud).not.toHaveBeenCalled();
});

it('falls back chunk by chunk to the next provider and records every model used', async () => {
  setup();
  vi.mocked(promptNanoMedia)
    .mockResolvedValueOnce('{"transcript":"Local"}')
    .mockRejectedValueOnce(new Error('No model'));
  const onUsage = vi.fn();
  const tokens = { inputTokens: 44, cachedInputTokens: 10, outputTokens: 12 };
  vi.mocked(generateMediaInCloud).mockImplementationOnce(
    (_app, _parts, _schema, _signal, record) => {
      record?.(tokens);
      return Promise.resolve('{"transcript":"Remoto"}');
    },
  );
  await expect(
    transcribeAudio(blob, context(['gemini-nano-local', 'google-ai-studio'], onUsage), signal),
  ).resolves.toEqual({ transcript: 'Local\nRemoto', models: ['gemini-nano', 'google-test'] });
  expect(generateMediaInCloud).toHaveBeenCalledOnce();
  expect(onUsage).toHaveBeenCalledExactlyOnceWith({
    ...tokens,
    provider: 'google-ai-studio',
    model: 'google-test',
  });
  expect(vi.mocked(generateMediaInCloud).mock.calls[0]?.[1][1]).toMatchObject({
    inlineData: { mimeType: 'audio/wav' },
  });
});

it('sends the whole recording to OpenAI first, without decoding it', async () => {
  const decode = setup();
  vi.mocked(transcribeWithOpenAi).mockResolvedValueOnce('Caixa de panelas');
  await expect(
    transcribeAudio(blob, context(['openai', 'google-ai-studio']), signal),
  ).resolves.toEqual({ transcript: 'Caixa de panelas', models: ['gpt-transcribe'] });
  expect(transcribeWithOpenAi).toHaveBeenCalledExactlyOnceWith(
    openAi,
    blob,
    expect.any(AbortSignal),
    expect.any(Function),
  );
  expect(decode).not.toHaveBeenCalled();
  expect(promptNanoMedia).not.toHaveBeenCalled();
});

it('converts an unsupported container to WAV chunks and sends those to OpenAI', async () => {
  const decode = setup();
  const phone = new Blob(['x'], { type: 'audio/3gpp' });
  vi.mocked(transcribeWithOpenAi).mockResolvedValue('Parte');
  await expect(
    transcribeAudio(phone, context(['openai', 'google-ai-studio']), signal),
  ).resolves.toEqual({ transcript: 'Parte\nParte', models: ['gpt-transcribe'] });
  expect(decode).toHaveBeenCalledOnce();
  expect(transcribeWithOpenAi).toHaveBeenCalledTimes(2);
  expect(vi.mocked(transcribeWithOpenAi).mock.calls[0]?.[1]).toMatchObject({ type: 'audio/wav' });
  expect(generateMediaInCloud).not.toHaveBeenCalled();
});

it('moves on to the next provider when the whole-file OpenAI request fails', async () => {
  setup();
  vi.mocked(transcribeWithOpenAi).mockRejectedValue(new Error('OpenAI request failed (500)'));
  vi.mocked(generateMediaInCloud).mockResolvedValue('{"transcript":"Parte"}');
  await expect(
    transcribeAudio(blob, context(['openai', 'google-ai-studio']), signal),
  ).resolves.toMatchObject({ models: ['google-test'] });
  await expect(transcribeAudio(blob, context(['openai']), signal)).rejects.toMatchObject({
    reason: 'cloud',
  });
});

it('uses OpenAI per chunk after the device model fails on a chunk', async () => {
  setup();
  vi.mocked(promptNanoMedia).mockRejectedValue(new Error('No model'));
  vi.mocked(transcribeWithOpenAi).mockResolvedValue('Texto');
  await expect(
    transcribeAudio(blob, context(['gemini-nano-local', 'openai']), signal),
  ).resolves.toEqual({ transcript: 'Texto\nTexto', models: ['gpt-transcribe'] });
  expect(vi.mocked(transcribeWithOpenAi).mock.calls[0]?.[1]).toMatchObject({ type: 'audio/wav' });
});

it('writes the author and timestamp without replacing an existing transcript or a deleted recording', () => {
  const result = { transcript: 'Caixa de livros', models: ['gemini-nano'] } as const;
  expect(audioTranscriptionPatch({}, result, 'now')).toEqual({
    transcript: 'Caixa de livros',
    model: 'gemini-nano',
    transcribedBy: 'ai',
    transcribedAt: 'now',
    transcribedSource: { via: 'device', model: 'gemini-nano', at: 'now' },
  });
  expect(
    audioTranscriptionPatch({}, { transcript: 'x', models: ['gpt-transcribe'] }, 'now'),
  ).toMatchObject({ transcribedSource: { via: 'cloud', model: 'gpt-transcribe', at: 'now' } });
  expect(
    audioTranscriptionPatch(
      {},
      { transcript: 'x', models: ['gemini-nano', 'gpt-transcribe'] },
      'now',
    ),
  ).toMatchObject({
    model: 'gpt-transcribe',
    transcribedSource: { via: 'mixed', models: ['gemini-nano', 'gpt-transcribe'], at: 'now' },
  });
  expect(audioTranscriptionPatch({ transcript: 'Manual' }, result, 'now')).toBeNull();
  expect(audioTranscriptionPatch({ deletedAt: 'earlier' }, result, 'now')).toBeNull();
});
