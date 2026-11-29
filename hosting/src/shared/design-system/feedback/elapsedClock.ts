/**
 * Relógio compartilhado para tempos decorridos: um único setInterval (1 s) enquanto houver
 * algum inscrito, em vez de um timer por linha da lista.
 */
export const ELAPSED_TICK_MS = 1_000;

const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
let now = 0;

const currentSecond = () => Math.floor(Date.now() / ELAPSED_TICK_MS) * ELAPSED_TICK_MS;

export function subscribeClock(listener: () => void): () => void {
  listeners.add(listener);
  if (!timer) {
    now = currentSecond();
    timer = setInterval(() => {
      now = currentSecond();
      listeners.forEach((notify) => {
        notify();
      });
    }, ELAPSED_TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

/** Instante atual em segundos inteiros (estável entre renders do mesmo tick). */
export function clockNow(): number {
  if (!timer) now = currentSecond();
  return now;
}

/** Quantidade de timers ativos (para testes). */
export const activeClockTimers = () => (timer ? 1 : 0);
