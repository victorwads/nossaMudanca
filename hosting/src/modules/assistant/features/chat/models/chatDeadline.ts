/** Race the task even when an adapter ignores cancellation. Never replay a timed-out write. */
export async function chatDeadline<T>(
  parent: AbortSignal | undefined,
  ms: number,
  run: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  parent?.throwIfAborted();
  const controller = new AbortController();
  const signal = parent ? AbortSignal.any([parent, controller.signal]) : controller.signal;
  const timer = setTimeout(
    () => controller.abort(new DOMException('Chat step timed out', 'TimeoutError')),
    ms,
  );
  let cancel: (() => void) | undefined;
  try {
    return await Promise.race([
      new Promise<never>((_, reject) => {
        cancel = () => {
          const reason: unknown = signal.reason;
          reject(
            reason instanceof Error
              ? reason
              : new DOMException('Chat step cancelled', 'AbortError'),
          );
        };
        signal.addEventListener('abort', cancel, { once: true });
      }),
      run(signal),
    ]);
  } finally {
    clearTimeout(timer);
    if (cancel) signal.removeEventListener('abort', cancel);
  }
}
