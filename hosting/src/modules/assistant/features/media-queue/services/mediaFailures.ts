export const MEDIA_FAILURE_REASONS = [
  'download',
  'decode',
  'nanoUnavailable',
  'nano',
  'cloud',
  'appCheck',
  'quota',
  'reviewContext',
  'invalidResponse',
  'save',
  'timeout',
] as const;
export type MediaFailureReason = (typeof MEDIA_FAILURE_REASONS)[number];

export class MediaProcessingError extends Error {
  override name = 'MediaProcessingError';

  constructor(
    readonly reason: MediaFailureReason,
    cause?: unknown,
    readonly localError?: unknown,
  ) {
    super(reason, { cause });
  }
}

export function failureDetail(error: unknown): string | undefined {
  if (error instanceof MediaProcessingError) {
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

const MAX_MEDIA_ATTEMPTS = 4;
export interface MediaFailure {
  reason: MediaFailureReason;
  detail?: string;
  attempts: number;
  retryAt: number | null;
  reprocessId?: string;
}

export function nextMediaFailure(
  reason: MediaFailureReason,
  attempts: number,
  now: number,
  detail?: string,
): MediaFailure {
  return {
    reason,
    ...(detail ? { detail } : {}),
    attempts,
    retryAt: attempts >= MAX_MEDIA_ATTEMPTS ? null : now + 60_000 * 2 ** (attempts - 1),
  };
}

export type MediaFailures = Map<string, MediaFailure>;
const memory = new Map<string, MediaFailures>();

export function createMediaFailureStore(scope: 'photo' | 'audio' | 'review', key: string) {
  const storageKey = `nossaMudanca.ai.${scope}Failures.v1:${key}`;
  function save(failures: MediaFailures) {
    try {
      if (failures.size) window.localStorage.setItem(storageKey, JSON.stringify([...failures]));
      else window.localStorage.removeItem(storageKey);
      memory.delete(storageKey);
    } catch {
      memory.set(storageKey, new Map(failures));
    }
  }
  return {
    storageKey,
    load(): MediaFailures {
      const fallback = memory.get(storageKey);
      if (fallback) return new Map(fallback);
      try {
        const raw: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? '[]');
        if (!Array.isArray(raw)) return new Map();
        return new Map(
          raw.filter((entry): entry is [string, MediaFailure] => {
            if (!Array.isArray(entry) || typeof entry[0] !== 'string') return false;
            const value = entry[1] as Partial<MediaFailure> | null | undefined;
            return (
              value?.reason !== undefined &&
              MEDIA_FAILURE_REASONS.includes(value.reason) &&
              (value.detail === undefined ||
                (typeof value.detail === 'string' && value.detail.length <= 500)) &&
              typeof value.attempts === 'number' &&
              Number.isInteger(value.attempts) &&
              value.attempts > 0 &&
              value.attempts <= MAX_MEDIA_ATTEMPTS &&
              (value.retryAt === null || Number.isFinite(value.retryAt)) &&
              (value.reprocessId === undefined || typeof value.reprocessId === 'string')
            );
          }),
        );
      } catch {
        return new Map();
      }
    },
    save,
    clear: () => save(new Map()),
  };
}

export async function runMediaStep<T>(
  signal: AbortSignal,
  timeoutMs: number,
  operation: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const stepSignal = AbortSignal.any([signal, controller.signal]);
  stepSignal.throwIfAborted();
  const timer = setTimeout(() => controller.abort(new MediaProcessingError('timeout')), timeoutMs);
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
