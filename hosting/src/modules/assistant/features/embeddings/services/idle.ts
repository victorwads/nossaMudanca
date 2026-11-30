/** Espera o navegador ficar ocioso (requestIdleCallback; fallback com setTimeout). */
export function whenIdle(timeoutMs = 2000): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(
        () => {
          resolve();
        },
        { timeout: timeoutMs },
      );
    } else {
      setTimeout(resolve, 50);
    }
  });
}
