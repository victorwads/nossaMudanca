import { baseContentType, pickRecordingMimeType, type AudioRecording } from '../models/audio';

export type RecorderError = 'unsupported' | 'denied' | 'unavailable' | 'busy' | 'timeout';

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
  /** Descarta a gravação. */
  cancel(): void;
}

/**
 * Gravador com o microfone "quente": o stream fica aberto alguns segundos depois de cada
 * gravação para a próxima começar na hora. `release()` fecha o microfone já.
 */
export interface AudioRecorder {
  /** Abre (ou reaproveita) o microfone sem gravar. */
  prepare(): Promise<void>;
  start(): Promise<ActiveRecording>;
  release(): void;
}

type RecorderLike = Pick<
  MediaRecorder,
  'start' | 'stop' | 'state' | 'mimeType' | 'addEventListener'
>;

export interface AudioRecorderOptions {
  /** Tempo máximo esperando o navegador abrir o microfone. */
  timeoutMs?: number;
  /** Quanto tempo o microfone fica aberto sem gravar. */
  keepAliveMs?: number;
  getUserMedia?: (constraints: MediaStreamConstraints) => Promise<MediaStream>;
  createRecorder?: (stream: MediaStream, mimeType: string | null) => RecorderLike;
  /** Estado da permissão, quando o navegador informa (`denied` falha na hora). */
  permissionState?: () => Promise<PermissionState | null>;
  now?: () => number;
}

export const MIC_TIMEOUT_MS = 8000;
export const MIC_KEEP_ALIVE_MS = 15000;

function reasonOf(error: unknown): RecorderError {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotReadableError' || name === 'AbortError') return 'busy';
  return 'unavailable';
}

function stopTracks(stream: MediaStream) {
  stream.getTracks().forEach((track) => {
    track.stop();
  });
}

interface LevelMeter {
  read: () => number;
  resume: () => void;
  close: () => void;
}

const silentMeter: LevelMeter = { read: () => 0, resume: () => undefined, close: () => undefined };

/** Medidor de nível via Web Audio; sem suporte, o nível fica 0. */
function createLevelMeter(stream: MediaStream): LevelMeter {
  if (typeof window === 'undefined') return silentMeter;
  const Context =
    (window.AudioContext as typeof AudioContext | undefined) ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Context) return silentMeter;
  try {
    const context = new Context();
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
      resume: () => void context.resume().catch(() => undefined),
      close: () => void context.close().catch(() => undefined),
    };
  } catch {
    return silentMeter;
  }
}

const browserGetUserMedia = (constraints: MediaStreamConstraints) => {
  if (typeof navigator === 'undefined' || !('mediaDevices' in navigator)) {
    return Promise.reject(new RecorderStartFailure('unsupported'));
  }
  return navigator.mediaDevices.getUserMedia(constraints);
};

const browserRecorder = (stream: MediaStream, mimeType: string | null): RecorderLike => {
  if (typeof MediaRecorder === 'undefined') throw new RecorderStartFailure('unsupported');
  return new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
};

const browserMimeType = () =>
  typeof MediaRecorder === 'undefined'
    ? null
    : pickRecordingMimeType((type) => MediaRecorder.isTypeSupported(type));

async function browserPermission(): Promise<PermissionState | null> {
  try {
    if (typeof navigator === 'undefined' || !('permissions' in navigator)) return null;
    const status = await navigator.permissions.query({ name: 'microphone' });
    return status.state;
  } catch {
    return null; // Firefox/Safari antigos não conhecem 'microphone'
  }
}

interface Microphone {
  stream: MediaStream;
  meter: LevelMeter;
}

export function createAudioRecorder(options: AudioRecorderOptions = {}): AudioRecorder {
  const {
    timeoutMs = MIC_TIMEOUT_MS,
    keepAliveMs = MIC_KEEP_ALIVE_MS,
    getUserMedia = browserGetUserMedia,
    createRecorder = browserRecorder,
    permissionState = browserPermission,
    now = () => Date.now(),
  } = options;
  let mic: Microphone | null = null;
  let opening: Promise<Microphone> | null = null;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  /** Muda a cada `release()`: aberturas antigas que terminarem depois são descartadas. */
  let generation = 0;

  const isLive = (current: Microphone) =>
    current.stream.getAudioTracks().some((track) => track.readyState === 'live');

  function close() {
    clearTimeout(idleTimer);
    if (!mic) return;
    mic.meter.close();
    stopTracks(mic.stream);
    mic = null;
  }

  function scheduleClose() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(close, keepAliveMs);
  }

  async function open(): Promise<Microphone> {
    const started = generation;
    if ((await permissionState()) === 'denied') throw new RecorderStartFailure('denied');
    const request = getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new RecorderStartFailure('timeout'));
      }, timeoutMs);
    });
    let stream: MediaStream;
    try {
      stream = await Promise.race([request, timeout]);
    } catch (error) {
      // Se o navegador responder depois do tempo limite, o microfone é fechado na hora.
      request.then(stopTracks, () => undefined);
      throw error instanceof RecorderStartFailure
        ? error
        : new RecorderStartFailure(reasonOf(error));
    } finally {
      clearTimeout(timer);
    }
    if (started !== generation) {
      stopTracks(stream);
      throw new RecorderStartFailure('unavailable');
    }
    close();
    mic = { stream, meter: createLevelMeter(stream) };
    scheduleClose();
    return mic;
  }

  function acquire(): Promise<Microphone> {
    clearTimeout(idleTimer);
    if (mic && isLive(mic)) return Promise.resolve(mic);
    close();
    opening ??= open().finally(() => {
      opening = null;
    });
    return opening;
  }

  return {
    prepare: async () => {
      await acquire();
      scheduleClose();
    },
    start: async () => {
      const current = await acquire();
      clearTimeout(idleTimer);
      current.meter.resume();
      let recorder: RecorderLike;
      try {
        recorder = createRecorder(current.stream, browserMimeType());
      } catch {
        scheduleClose();
        throw new RecorderStartFailure('unsupported');
      }
      const chunks: Blob[] = [];
      recorder.addEventListener('dataavailable', (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      });
      const startedAt = now();
      recorder.start(250);
      return {
        elapsedMs: () => now() - startedAt,
        level: () => current.meter.read(),
        stop: () =>
          new Promise<AudioRecording>((resolve) => {
            const durationMs = now() - startedAt;
            const done = () => {
              scheduleClose();
              const contentType = baseContentType(recorder.mimeType);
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
          scheduleClose();
        },
      };
    },
    release: () => {
      generation += 1;
      close();
    },
  };
}
