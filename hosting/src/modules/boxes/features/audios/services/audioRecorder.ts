import { baseContentType, pickRecordingMimeType, type AudioRecording } from '../models/audio';

export type RecorderError = 'unsupported' | 'denied' | 'unavailable';

export class RecorderStartFailure extends Error {
  constructor(readonly reason: RecorderError) {
    super(`Não foi possível gravar: ${reason}`);
  }
}

/** Gravação em andamento. */
export interface ActiveRecording {
  /** Tempo gravado até agora, em ms. */
  elapsedMs(): number;
  /** Nível de entrada de 0 a 1 (para o medidor). */
  level(): number;
  /** Finaliza e devolve o áudio gravado. */
  stop(): Promise<AudioRecording>;
  /** Descarta a gravação e libera o microfone. */
  cancel(): void;
}

type AudioContextConstructor = typeof AudioContext;

function reasonOf(error: unknown): RecorderError {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  return 'unavailable';
}

/** Medidor de nível via Web Audio; sem suporte, o nível fica 0. */
function createLevelMeter(stream: MediaStream): { read: () => number; close: () => void } {
  const Context =
    (window.AudioContext as AudioContextConstructor | undefined) ??
    (window as Window & { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext;
  if (!Context) return { read: () => 0, close: () => undefined };
  try {
    const context = new Context();
    void context.resume().catch(() => undefined);
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    return {
      read: () => {
        analyser.getByteTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) sum += ((sample - 128) / 128) ** 2;
        return Math.min(1, Math.sqrt(sum / samples.length) * 4);
      },
      close: () => void context.close().catch(() => undefined),
    };
  } catch {
    return { read: () => 0, close: () => undefined };
  }
}

/** Pede o microfone e começa a gravar (MediaRecorder). */
export async function startRecording(): Promise<ActiveRecording> {
  if (
    typeof navigator === 'undefined' ||
    !('mediaDevices' in navigator) ||
    typeof MediaRecorder === 'undefined'
  ) {
    throw new RecorderStartFailure('unsupported');
  }
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
    });
  } catch (error) {
    throw new RecorderStartFailure(reasonOf(error));
  }
  const release = () => {
    stream.getTracks().forEach((track) => {
      track.stop();
    });
  };
  const mimeType = pickRecordingMimeType((type) => MediaRecorder.isTypeSupported(type));
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  } catch {
    release();
    throw new RecorderStartFailure('unsupported');
  }
  const meter = createLevelMeter(stream);
  const chunks: Blob[] = [];
  recorder.addEventListener('dataavailable', (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  });
  const startedAt = Date.now();
  recorder.start(250);
  const finish = () => {
    meter.close();
    release();
  };

  return {
    elapsedMs: () => Date.now() - startedAt,
    level: () => meter.read(),
    stop: () =>
      new Promise<AudioRecording>((resolve) => {
        const durationMs = Date.now() - startedAt;
        const done = () => {
          finish();
          const contentType = baseContentType(
            recorder.mimeType ? recorder.mimeType : (mimeType ?? ''),
          );
          resolve({ blob: new Blob(chunks, { type: contentType }), contentType, durationMs });
        };
        if (recorder.state === 'inactive') {
          done();
          return;
        }
        recorder.addEventListener('stop', done, { once: true });
        recorder.stop();
      }),
    cancel: () => {
      if (recorder.state !== 'inactive') recorder.stop();
      finish();
    },
  };
}
