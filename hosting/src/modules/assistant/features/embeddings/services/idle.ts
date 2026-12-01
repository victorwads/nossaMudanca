/** Defer index work until idle; cancellation releases the tab lease even if the tab freezes. */
export function whenIdle(timeoutMs = 2000, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    let cancel: () => void;
    const done = () => {
      signal?.removeEventListener('abort', abort);
      resolve();
    };
    const abort = () => {
      cancel();
      done();
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(done, { timeout: timeoutMs });
      cancel = () => window.cancelIdleCallback(id);
    } else {
      const id = window.setTimeout(done, 0);
      cancel = () => window.clearTimeout(id);
    }
    signal?.addEventListener('abort', abort, { once: true });
  });
}
