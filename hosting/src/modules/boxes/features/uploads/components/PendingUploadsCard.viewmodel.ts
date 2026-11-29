import { useUploadActions, useUploadEntries, useUploadQueue } from '../context/uploadQueueContext';
import type { UploadEntry } from '../models/upload';

/** Tudo que está guardado no aparelho esperando envio, com tentar de novo / descartar. */
export function usePendingUploadsCardViewModel() {
  const queue = useUploadQueue();
  const entries = useUploadEntries();
  const actions = useUploadActions();
  const { t } = actions;
  const newestFirst = [...entries].reverse();
  const where = (entry: UploadEntry) =>
    entry.job.kind === 'audio'
      ? t.boxAudio(entry.job.boxCode)
      : entry.job.itemId
        ? t.itemPhoto(entry.job.boxCode)
        : t.boxPhoto(entry.job.boxCode);
  const view = (entry: UploadEntry) => ({
    id: entry.job.id,
    entry,
    where: where(entry),
    when: t.capturedAt(new Date(entry.job.createdAt)),
    summary: `${where(entry)} · ${t.capturedAt(new Date(entry.job.createdAt))}`,
    previewUrl: entry.previewUrl,
    status: actions.status(entry),
    canRetry: actions.canRetry(entry),
    retry: () => {
      actions.retry(entry);
    },
    discard: () => {
      actions.discard(entry);
    },
  });
  return {
    t,
    visible: queue !== null,
    empty: entries.length === 0,
    unsaved: queue?.hasUnsaved() ?? false,
    photos: newestFirst.filter((entry) => entry.job.kind === 'photo').map(view),
    audios: newestFirst.filter((entry) => entry.job.kind === 'audio').map(view),
  };
}
