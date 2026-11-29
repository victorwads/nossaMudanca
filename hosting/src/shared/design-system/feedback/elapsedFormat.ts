const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const pair = (major: number, majorUnit: string, minor: number, minorUnit: string) =>
  minor > 0 ? `${major}${majorUnit} ${minor}${minorUnit}` : `${major}${majorUnit}`;

/** Tempo decorrido compacto: 20s, 1m 20s, 1h 5m, 2d 3h (duas unidades no máximo). */
export function formatElapsed(elapsedMs: number): string {
  const seconds = Math.max(0, Math.floor(elapsedMs / 1000));
  if (seconds < MINUTE) return `${seconds}s`;
  if (seconds < HOUR) return pair(Math.floor(seconds / MINUTE), 'm', seconds % MINUTE, 's');
  if (seconds < DAY) {
    return pair(Math.floor(seconds / HOUR), 'h', Math.floor((seconds % HOUR) / MINUTE), 'm');
  }
  return pair(Math.floor(seconds / DAY), 'd', Math.floor((seconds % DAY) / HOUR), 'h');
}
