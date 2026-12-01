import {
  failureDetail,
  nextMediaFailure,
  MediaProcessingError,
  runMediaStep,
  type MediaFailureReason,
  type MediaFailures,
} from './mediaFailures';

export interface MediaQueueProgress {
  phase: 'idle' | 'scanning' | 'processing' | 'done' | 'scanError';
  total: number;
  processed: number;
  failed: number;
  exhausted: number;
  reasons: Partial<Record<MediaFailureReason, number>>;
  failureItems: { path: string; reason: MediaFailureReason; detail?: string }[];
  retryAt: number | null;
}

export function mediaQueueProgress(
  failures: MediaFailures,
  phase: MediaQueueProgress['phase'] = 'idle',
  total = 0,
  processed = 0,
): MediaQueueProgress {
  const reasons: MediaQueueProgress['reasons'] = {};
  const failureItems: MediaQueueProgress['failureItems'] = [];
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

  return {
    phase,
    total,
    processed,
    failed: failures.size,
    exhausted,
    reasons,
    failureItems,
    retryAt,
  };
}

// Read through a helper so TypeScript does not narrow across asynchronous boundaries.
const isAborted = (signal: AbortSignal) => signal.aborted;

export async function runMediaQueue<
  Candidate extends { path: string; reprocessId?: string },
  Result,
>({
  list,
  analyze,
  save,
  signal,
  report,
  failures,
  persist,
  retryNow = false,
  execute = true,
  now = Date.now,
  timeoutMs = 90_000,
  session,
}: {
  list: (signal: AbortSignal) => Promise<{ items: Candidate[]; complete: boolean }>;
  analyze: (item: Candidate, signal: AbortSignal) => Promise<Result>;
  save: (item: Candidate, result: Result, signal: AbortSignal) => Promise<void>;
  signal: AbortSignal;
  report: (progress: MediaQueueProgress) => void;
  failures: MediaFailures;
  persist: (failures: MediaFailures) => void;
  retryNow?: boolean;
  execute?: boolean;
  now?: () => number;
  timeoutMs?: number;
  /**
   * Items finished earlier in this run of the queue. A write by the queue wakes it again, and a
   * new pass must keep counting from there instead of restarting at "0 of N" mid-run.
   */
  session?: { processed: number };
}) {
  const done = session ?? { processed: 0 };
  let total = done.processed + failures.size;
  let processed = done.processed;
  function progress(phase: MediaQueueProgress['phase']) {
    const snapshot = mediaQueueProgress(failures, phase, total, processed);
    if (!signal.aborted) report(snapshot);
    return snapshot.retryAt;
  }

  let items: Candidate[];
  let complete: boolean;
  try {
    // Keep the last published count visible during a rescan.
    ({ items, complete } = await runMediaStep(signal, timeoutMs, list));
    signal.throwIfAborted();
  } catch {
    progress('scanError');
    return null;
  }
  const candidates = new Map(items.map((item) => [item.path, item]));
  // Nothing left: the next item starts a new run, counted from zero.
  if (items.length === 0) done.processed = 0;
  processed = done.processed;
  total =
    done.processed +
    items.length +
    (complete ? 0 : [...failures.keys()].filter((path) => !candidates.has(path)).length);
  let pruned = false;
  for (const [path, failure] of failures) {
    const item = candidates.get(path);
    if (item ? item.reprocessId !== failure.reprocessId : complete)
      pruned = failures.delete(path) || pruned;
  }
  if (pruned) persist(failures);

  if (!execute) {
    progress(total ? 'idle' : 'done');
    return null;
  }

  for (const item of items) {
    if (signal.aborted) return null;
    const previous = failures.get(item.path);
    if (!retryNow && previous && (previous.retryAt === null || previous.retryAt > now())) continue;
    progress('processing');
    let stage: MediaFailureReason = 'nano';
    try {
      const result = await runMediaStep(signal, timeoutMs, (abort) => analyze(item, abort));
      stage = 'save';
      await runMediaStep(signal, timeoutMs, (abort) => save(item, result, abort));
      signal.throwIfAborted();
      processed += 1;
      done.processed = processed;
      if (failures.delete(item.path)) persist(failures);
    } catch (error) {
      if (isAborted(signal)) return null;
      const reason = error instanceof MediaProcessingError ? error.reason : stage;
      const attempts = retryNow && previous?.retryAt === null ? 1 : (previous?.attempts ?? 0) + 1;
      failures.set(item.path, {
        ...nextMediaFailure(reason, attempts, now(), failureDetail(error)),
        ...(item.reprocessId ? { reprocessId: item.reprocessId } : {}),
      });
      persist(failures);
    }
  }
  progress('done');
  // Missing candidates in a partial cache wait for the replica, not a hot retry loop.
  let retryAt: number | null = null;
  for (const [path, failure] of failures) {
    if (candidates.has(path) && failure.retryAt !== null)
      retryAt = Math.min(retryAt ?? failure.retryAt, failure.retryAt);
  }
  return retryAt;
}
