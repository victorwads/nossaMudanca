import type { FirebaseApp } from 'firebase/app';
import { afterEach, expect, it, vi } from 'vitest';
import { generateMediaInCloud } from '../../media-queue/services/cloudMediaModel';
import { promptNanoMedia } from '../../nano/services/nanoModel';
import { audioTranscriptionPatch } from './localAudioRepository';
import { audioChunks, wavBytes } from './prepareAudio';
import { transcribeAudio } from './transcribeAudio';

vi.mock('../../media-queue/services/cloudMediaModel', () => ({
  CLOUD_MEDIA_MODEL: 'google-test',
  generateMediaInCloud: vi.fn(),
}));
vi.mock('../../nano/services/nanoModel', () => ({
  NANO_MODEL: 'gemini-nano',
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
const app = {} as FirebaseApp;
const signal = new AbortController().signal;
const blob = new Blob(['test'], { type: 'audio/webm' });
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
  await expect(transcribeAudio(app, blob, 'pt-BR', false, signal)).resolves.toEqual({
    transcript: 'Primeiro\nSegundo',
    model: 'gemini-nano',
  });
  expect(decode).toHaveBeenCalledOnce();
  expect(promptNanoMedia).toHaveBeenCalledTimes(2);
  expect(vi.mocked(promptNanoMedia).mock.calls[0]?.[0]).toMatchObject({ type: 'audio' });
  expect(generateMediaInCloud).not.toHaveBeenCalled();
});

it('uses cloud only with explicit consent and only for a failed chunk', async () => {
  setup();
  vi.mocked(promptNanoMedia).mockRejectedValueOnce(
    new DOMException('No model', 'NotSupportedError'),
  );
  await expect(transcribeAudio(app, blob, 'pt-BR', false, signal)).rejects.toThrow();
  expect(generateMediaInCloud).not.toHaveBeenCalled();
  vi.mocked(promptNanoMedia)
    .mockResolvedValueOnce('{"transcript":"Local"}')
    .mockRejectedValueOnce(new Error('No model'));
  const onCloudUsage = vi.fn();
  const tokens = { inputTokens: 44, cachedInputTokens: 10, outputTokens: 12 };
  vi.mocked(generateMediaInCloud).mockImplementationOnce(
    (_app, _parts, _schema, _signal, record) => {
      record?.(tokens);
      return Promise.resolve('{"transcript":"Remoto"}');
    },
  );
  await expect(
    transcribeAudio(app, blob, 'pt-BR', true, signal, undefined, onCloudUsage),
  ).resolves.toEqual({
    transcript: 'Local\nRemoto',
    model: 'google-test',
    localModel: 'gemini-nano',
  });
  expect(generateMediaInCloud).toHaveBeenCalledOnce();
  expect(onCloudUsage).toHaveBeenCalledExactlyOnceWith(tokens);
  expect(vi.mocked(generateMediaInCloud).mock.calls[0]?.[1][1]).toMatchObject({
    inlineData: { mimeType: 'audio/wav' },
  });
});

it('writes the author and timestamp without replacing an existing transcript or a deleted recording', () => {
  const result = { transcript: 'Caixa de livros', model: 'gemini-nano' };
  expect(audioTranscriptionPatch({}, result, 'now')).toEqual({
    ...result,
    transcribedBy: 'ai',
    transcribedAt: 'now',
    transcribedSource: { via: 'device', model: 'gemini-nano', at: 'now' },
  });
  expect(audioTranscriptionPatch({ transcript: 'Manual' }, result, 'now')).toBeNull();
  expect(audioTranscriptionPatch({ deletedAt: 'earlier' }, result, 'now')).toBeNull();
});
