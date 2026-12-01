const SAMPLE_RATE = 16_000;
export const AUDIO_CHUNK_SECONDS = 20;

export async function decodeAudio(blob: Blob, signal: AbortSignal) {
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const bytes = await blob.arrayBuffer();
  signal.throwIfAborted();
  const audio = await context.decodeAudioData(bytes);
  signal.throwIfAborted();
  if (!audio.length) throw new DOMException('The audio is empty', 'EncodingError');
  return audio;
}

/** A fresh mono PCM AudioBuffer per request prevents session history from growing. */
export function* audioChunks(source: AudioBuffer, seconds = AUDIO_CHUNK_SECONDS) {
  const size = Math.max(1, Math.round(source.sampleRate * seconds));
  const channels = Array.from({ length: source.numberOfChannels }, (_, c) =>
    source.getChannelData(c),
  );
  for (let start = 0; start < source.length; start += size) {
    const length = Math.min(size, source.length - start);
    const chunk = new AudioBuffer({ length, numberOfChannels: 1, sampleRate: source.sampleRate });
    const mono = chunk.getChannelData(0);
    for (const channel of channels) {
      for (let i = 0; i < length; i += 1)
        mono[i] = (mono[i] ?? 0) + (channel[start + i] ?? 0) / channels.length;
    }
    yield chunk;
  }
}

/** PCM WAV is accepted by the cloud backend, unlike some MediaRecorder containers. */
export function wavBytes(source: AudioBuffer) {
  const data = new Uint8Array(44 + source.length * 2);
  const view = new DataView(data.buffer);
  const write = (offset: number, text: string) => data.set(new TextEncoder().encode(text), offset);
  write(0, 'RIFF');
  view.setUint32(4, data.length - 8, true);
  write(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, source.sampleRate, true);
  view.setUint32(28, source.sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, 'data');
  view.setUint32(40, data.length - 44, true);
  const channel = source.getChannelData(0);
  for (let i = 0; i < channel.length; i += 1) {
    const value = Math.max(-1, Math.min(1, channel[i] ?? 0));
    view.setInt16(44 + i * 2, value < 0 ? value * 32768 : value * 32767, true);
  }
  return data;
}
