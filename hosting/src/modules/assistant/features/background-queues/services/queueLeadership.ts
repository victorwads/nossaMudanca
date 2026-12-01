export const AI_QUEUE_LOCK = 'nossaMudanca.ai.backgroundQueues';

export interface QueueLease {
  signal: AbortSignal;
  run: <T>(operation: () => Promise<T>) => Promise<T>;
}

/** Keep ownership until all queue callbacks have observed cancellation and drained. */
export function requestQueueLeadership(
  locks: LockManager,
  signal: AbortSignal,
  onLease: (lease: QueueLease) => void,
) {
  return locks.request(AI_QUEUE_LOCK, { signal }, async () => {
    if (signal.aborted) return;
    const pending = new Set<Promise<unknown>>();
    const released = new Promise<void>((resolve) =>
      signal.addEventListener('abort', () => resolve(), { once: true }),
    );
    onLease({
      signal,
      run: async (operation) => {
        signal.throwIfAborted();
        const job = Promise.resolve().then(() => {
          signal.throwIfAborted();
          return operation();
        });
        pending.add(job);
        try {
          return await job;
        } finally {
          pending.delete(job);
        }
      },
    });
    await released;
    await Promise.allSettled(pending);
  });
}
