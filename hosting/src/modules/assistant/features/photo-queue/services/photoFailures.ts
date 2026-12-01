export const PHOTO_FAILURE_REASONS = [
  'download',
  'decode',
  'nanoUnavailable',
  'nano',
  'cloud',
  'appCheck',
  'quota',
  'invalidResponse',
  'save',
  'timeout',
] as const;
export type PhotoFailureReason = (typeof PHOTO_FAILURE_REASONS)[number];

export class PhotoProcessingError extends Error {
  override name = 'PhotoProcessingError';

  constructor(
    readonly reason: PhotoFailureReason,
    cause?: unknown,
    readonly localError?: unknown,
  ) {
    super(reason, { cause });
  }
}

export function failureDetail(error: unknown): string | undefined {
  if (error instanceof PhotoProcessingError) {
    const details = [failureDetail(error.cause), failureDetail(error.localError)].filter(Boolean);
    return details.length ? details.join(' · ').slice(0, 500) : undefined;
  }
  if (!(error instanceof Error)) return undefined;
  // Provider messages may contain URLs with tokens; never store those URLs or entire responses.
  return `${error.name}: ${error.message.replace(/https?:\/\/\S+/gi, '[URL]').replace(/\s+/g, ' ')}`.slice(
    0,
    360,
  );
}

const MAX_PHOTO_ATTEMPTS = 4;
export interface PhotoFailure {
  reason: PhotoFailureReason;
  detail?: string;
  attempts: number;
  retryAt: number | null;
}

export function nextPhotoFailure(
  reason: PhotoFailureReason,
  attempts: number,
  now: number,
  detail?: string,
): PhotoFailure {
  return {
    reason,
    ...(detail ? { detail } : {}),
    attempts,
    retryAt: attempts >= MAX_PHOTO_ATTEMPTS ? null : now + 60_000 * 2 ** (attempts - 1),
  };
}

export type PhotoFailures = Map<string, PhotoFailure>;
const memory = new Map<string, PhotoFailures>();

export function createPhotoFailureStore(key: string) {
  const storageKey = `nossaMudanca.ai.photoFailures.v1:${key}`;
  return {
    load(): PhotoFailures {
      try {
        const raw: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? '[]');
        if (!Array.isArray(raw)) return new Map();
        return new Map(
          raw.filter((entry): entry is [string, PhotoFailure] => {
            if (!Array.isArray(entry) || typeof entry[0] !== 'string') return false;
            const value = entry[1] as Partial<PhotoFailure> | null | undefined;
            return (
              value?.reason !== undefined &&
              PHOTO_FAILURE_REASONS.includes(value.reason) &&
              (value.detail === undefined ||
                (typeof value.detail === 'string' && value.detail.length <= 500)) &&
              typeof value.attempts === 'number' &&
              Number.isInteger(value.attempts) &&
              value.attempts > 0 &&
              value.attempts <= MAX_PHOTO_ATTEMPTS &&
              (value.retryAt === null || Number.isFinite(value.retryAt))
            );
          }),
        );
      } catch {
        return new Map(memory.get(key));
      }
    },
    save(failures: PhotoFailures) {
      try {
        if (failures.size) window.localStorage.setItem(storageKey, JSON.stringify([...failures]));
        else window.localStorage.removeItem(storageKey);
        memory.delete(key);
      } catch {
        memory.set(key, new Map(failures));
      }
    },
  };
}

export const isPhotoWorkAborted = (signal: AbortSignal) => signal.aborted;

export async function runPhotoStep<T>(
  signal: AbortSignal,
  timeoutMs: number,
  operation: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const stepSignal = AbortSignal.any([signal, controller.signal]);
  stepSignal.throwIfAborted();
  const timer = setTimeout(() => controller.abort(new PhotoProcessingError('timeout')), timeoutMs);
  let abort: () => void = () => undefined;
  try {
    return await Promise.race([
      new Promise<never>((_, reject) => {
        abort = () => {
          const reason: unknown = stepSignal.reason;
          reject(reason instanceof Error ? reason : new DOMException('Aborted', 'AbortError'));
        };
        stepSignal.addEventListener('abort', abort, { once: true });
      }),
      operation(stepSignal),
    ]);
  } finally {
    clearTimeout(timer);
    stepSignal.removeEventListener('abort', abort);
  }
}
