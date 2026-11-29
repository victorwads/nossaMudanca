import { useSyncExternalStore } from 'react';
import { clockNow, subscribeClock } from './elapsedClock';
import { formatElapsed } from './elapsedFormat';

export interface ElapsedTimeProps {
  /** Instante de referência (ISO). */
  since: string;
}

/** Tempo decorrido desde `since` (20s, 1m 20s, 1h 5m), atualizado a cada 1 s por um relógio compartilhado. */
export function ElapsedTime({ since }: ElapsedTimeProps) {
  const now = useSyncExternalStore(subscribeClock, clockNow, clockNow);
  const start = Date.parse(since);
  if (Number.isNaN(start)) return null;
  return (
    <time className="ds-elapsed" dateTime={since}>
      {formatElapsed(now - start)}
    </time>
  );
}
