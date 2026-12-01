import type { BoxForReview } from '@nossa-mudanca/app-tools';
import type { ReviewFailures } from './reviewFailures';

export interface ReadyBox {
  code: string;
  /** Changes when the box content changes, so earlier failures stop applying. */
  signature: string;
}

export function readyBox(box: BoxForReview): ReadyBox {
  return {
    code: box.code,
    signature: JSON.stringify([
      box.expectedContentChangedAt,
      box.items.length,
      box.photos.length,
      box.audios.length,
    ]),
  };
}

/** Boxes that can start a review conversation now: ready, not running, not waiting on a failure. */
export function eligibleBoxes(
  ready: readonly ReadyBox[],
  failures: ReviewFailures,
  running: ReadonlySet<string>,
  now: number,
  manual: boolean,
) {
  return ready.filter(({ code }) => {
    if (running.has(code)) return false;
    const failure = failures.get(code);
    return !failure || manual || (failure.retryAt !== null && failure.retryAt <= now);
  });
}

/** Next time a failed box becomes eligible by itself. */
export function nextRetryAt(ready: readonly ReadyBox[], failures: ReviewFailures) {
  let next: number | null = null;
  for (const { code } of ready) {
    const retryAt = failures.get(code)?.retryAt;
    if (retryAt != null) next = Math.min(next ?? retryAt, retryAt);
  }
  return next;
}
