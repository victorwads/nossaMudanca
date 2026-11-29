import { createContext, useCallback, useContext, useSyncExternalStore } from 'react';
import { useTranslation } from '@/shared/i18n';
import type { UploadEntry } from '../models/upload';
import type { UploadQueue } from '../services/uploadQueue';

/** Fila global de envios (montada no App, fora das telas); `null` no modo local. */
export const UploadQueueContext = createContext<UploadQueue | null>(null);

export function useUploadQueue(): UploadQueue | null {
  return useContext(UploadQueueContext);
}

const NO_ENTRIES: readonly UploadEntry[] = [];
const noop = () => undefined;

/** Envios na fila, atualizados a cada mudança de estado/progresso. */
export function useUploadEntries(): readonly UploadEntry[] {
  const queue = useUploadQueue();
  const subscribe = useCallback(
    (listener: () => void) => (queue ? queue.subscribe(listener) : noop),
    [queue],
  );
  const snapshot = useCallback(() => (queue ? queue.getEntries() : NO_ENTRIES), [queue]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

export interface UploadStatusView {
  label: string;
  tone: 'info' | 'error';
}

/** Textos de estado e ações (tentar de novo / descartar) comuns às listas de envios. */
export function useUploadActions() {
  const { scoped: t } = useTranslation((translation) => translation.boxes.uploads);
  const queue = useUploadQueue();
  const status = (entry: UploadEntry): UploadStatusView => {
    switch (entry.state) {
      case 'saving':
        return { label: t.saving, tone: 'info' };
      case 'queued':
        return { label: t.queued, tone: 'info' };
      case 'uploading':
        return { label: t.uploading(Math.round(entry.progress * 100)), tone: 'info' };
      case 'error': {
        const reason = entry.job.lastError ?? 'failed';
        const label = { failed: t.errorFailed, denied: t.errorDenied, gone: t.errorGone }[reason];
        return { label, tone: 'error' };
      }
    }
  };
  return {
    t,
    status,
    canRetry: (entry: UploadEntry) => entry.state === 'error',
    retry: (entry: UploadEntry) => {
      queue?.retry(entry.job.id);
    },
    discard: (entry: UploadEntry) => {
      if (queue && window.confirm(t.confirmDiscard)) void queue.discard(entry.job.id);
    },
  };
}
