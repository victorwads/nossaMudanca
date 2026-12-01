import type { MediaQueueProgress } from '../../media-queue/services/mediaQueue';
import type { useMediaQueue } from '../../media-queue/hooks/useMediaQueue';
import type { NanoStatus } from '../../nano/services/nanoModel';

interface QueueCopy {
  noMove: string;
  off: string;
  paused: string;
  waiting: string;
  checking: string;
  scanning: string;
  processing: string;
  scanError: string;
  done: string;
  failed: (count: number) => string;
  exhausted: (count: number) => string;
  failureItem: (box: string, id: string) => string;
  failureReasons: Record<string, string>;
  progress: (done: string, total: string) => string;
  pause: string;
  resume: string;
}

export function mediaQueueSettings(
  queue: ReturnType<typeof useMediaQueue>,
  enabled: boolean,
  allowCloud: boolean,
  nano: NanoStatus | null,
  number: Intl.NumberFormat,
  copy: QueueCopy,
) {
  const progress = queue.progress;
  const ready = nano?.state === 'available';
  const statusLine = !queue.hasMove
    ? copy.noMove
    : !enabled
      ? copy.off
      : queue.paused
        ? copy.paused
        : progress?.phase === 'processing'
          ? copy.processing
          : progress?.phase === 'scanError'
            ? copy.scanError
            : !ready && !allowCloud
              ? nano
                ? copy.waiting
                : copy.checking
              : progress?.phase === 'done'
                ? progress.failed
                  ? null
                  : copy.done
                : copy.scanning;
  function failedItems(p: MediaQueueProgress) {
    return p.failureItems.flatMap(({ path, reason, detail }) => {
      const box = path.split('/')[3];
      const id = path.split('/').at(-1);
      if (!box || !id) return [];
      return [
        {
          key: path,
          label: copy.failureItem(box, id.slice(-6)),
          reason: [copy.failureReasons[reason], detail].filter(Boolean).join(' · '),
        },
      ];
    });
  }
  return {
    statusLine,
    failures: progress?.failed
      ? {
          summary: copy.failed(progress.failed),
          items: failedItems(progress),
          retry: progress.exhausted ? copy.exhausted(progress.exhausted) : null,
          autoRetry: enabled && progress.retryAt !== null && !queue.paused && (ready || allowCloud),
        }
      : null,
    canRetry:
      !queue.paused &&
      queue.canControl &&
      (!progress ||
        progress.phase === 'scanError' ||
        (progress.phase === 'done' && (progress.failed > 0 || !ready))),
    retryNow: queue.retryNow,
    value: progress?.processed ?? 0,
    max: progress?.total ?? 0,
    progressText: copy.progress(
      number.format(progress?.processed ?? 0),
      number.format(progress?.total ?? 0),
    ),
    canControl: queue.canControl,
    toggle: queue.toggle,
    toggleLabel: queue.paused ? copy.resume : copy.pause,
  };
}
