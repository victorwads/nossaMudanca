import type { PhotoAnalysis, PhotoCandidate } from './localPhotoRepository';
import {
  failureDetail,
  isPhotoWorkAborted,
  nextPhotoFailure,
  PhotoProcessingError,
  runPhotoStep,
  type PhotoFailureReason,
  type PhotoFailures,
} from './photoFailures';

export interface PhotoQueueProgress {
  phase: 'scanning' | 'processing' | 'done' | 'scanError';
  total: number;
  processed: number;
  failed: number;
  exhausted: number;
  reasons: Partial<Record<PhotoFailureReason, number>>;
  failureItems: { path: string; reason: PhotoFailureReason; detail?: string }[];
  retryAt: number | null;
}

export async function runPhotoQueue({
  list,
  analyze,
  save,
  signal,
  report,
  failures,
  persist,
  retryNow = false,
  now = Date.now,
  timeoutMs = 90_000,
}: {
  list: (signal: AbortSignal) => Promise<PhotoCandidate[]>;
  analyze: (photo: PhotoCandidate, signal: AbortSignal) => Promise<PhotoAnalysis>;
  save: (photo: PhotoCandidate, result: PhotoAnalysis, signal: AbortSignal) => Promise<void>;
  signal: AbortSignal;
  report: (progress: PhotoQueueProgress) => void;
  failures: PhotoFailures;
  persist: (failures: PhotoFailures) => void;
  retryNow?: boolean;
  now?: () => number;
  timeoutMs?: number;
}) {
  let total = failures.size;
  let processed = 0;
  function progress(phase: PhotoQueueProgress['phase']) {
    const reasons: PhotoQueueProgress['reasons'] = {};
    const failureItems: PhotoQueueProgress['failureItems'] = [];
    let exhausted = 0;
    let retryAt: number | null = null;
    for (const [path, failure] of failures) {
      failureItems.push({
        path,
        reason: failure.reason,
        ...(failure.detail ? { detail: failure.detail } : {}),
      });
      reasons[failure.reason] = (reasons[failure.reason] ?? 0) + 1;
      if (failure.retryAt === null) exhausted += 1;
      else retryAt = Math.min(retryAt ?? failure.retryAt, failure.retryAt);
    }
    if (!signal.aborted)
      report({
        phase,
        total,
        processed,
        failed: failures.size,
        exhausted,
        reasons,
        failureItems,
        retryAt,
      });
    return retryAt;
  }

  let photos: PhotoCandidate[];
  try {
    progress('scanning');
    photos = await runPhotoStep(signal, timeoutMs, list);
    signal.throwIfAborted();
  } catch {
    progress('scanError');
    return null;
  }
  total = photos.length;
  const paths = new Set(photos.map((photo) => photo.path));
  let pruned = false;
  for (const path of failures.keys()) {
    if (!paths.has(path)) pruned = failures.delete(path) || pruned;
  }
  if (pruned) persist(failures);

  for (const photo of photos) {
    if (signal.aborted) return null;
    const previous = failures.get(photo.path);
    if (!retryNow && previous && (previous.retryAt === null || previous.retryAt > now())) continue;
    progress('processing');
    let stage: PhotoFailureReason = 'nano';
    try {
      const result = await runPhotoStep(signal, timeoutMs, (abort) => analyze(photo, abort));
      stage = 'save';
      await runPhotoStep(signal, timeoutMs, (abort) => save(photo, result, abort));
      signal.throwIfAborted();
      processed += 1;
      if (failures.delete(photo.path)) persist(failures);
    } catch (error) {
      if (isPhotoWorkAborted(signal)) return null;
      const reason = error instanceof PhotoProcessingError ? error.reason : stage;
      const attempts = retryNow && previous?.retryAt === null ? 1 : (previous?.attempts ?? 0) + 1;
      failures.set(photo.path, nextPhotoFailure(reason, attempts, now(), failureDetail(error)));
      persist(failures);
    }
  }
  return progress('done');
}
