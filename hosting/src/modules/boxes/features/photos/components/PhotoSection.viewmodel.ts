import { useCallback, useEffect, useRef, useState } from 'react';
import { mediaSourceLabel } from '../../packing/models/mediaSourceLabel';
import { useCurrentMove, useMoves } from '@/modules/moves';
import { useTranslation } from '@/shared/i18n';
import { useMediaUrls } from '@/shared/media/useMediaUrls';
import {
  useUploadActions,
  useUploadEntries,
  useUploadQueue,
} from '../../uploads/context/uploadQueueContext';
import { usePhotoRepository } from '../context/photoRepositoryContext';
import type { PhotoTextField } from '../../packing/services/mediaTextFields';
import { normalizeDescription, type Photo, type PhotoTarget } from '../models/photo';

type Load = { status: 'loading' } | { status: 'ready'; photos: Photo[] } | { status: 'error' };

const NO_MEDIA: Photo[] = [];

export interface PhotoSectionOptions {
  target: PhotoTarget;
  /** Avisa o novo total de fotos (para atualizar contadores na tela). */
  onCountChange?: (count: number) => void;
  /** Caixa fechada: não aceita fotos novas (as existentes continuam visíveis). */
  locked?: boolean;
  /** Reabre a caixa fechada (ação do aviso); sem ela o aviso só informa. */
  onReopen?: () => void;
}

export function usePhotoSectionViewModel({
  target,
  onCountChange,
  locked = false,
}: PhotoSectionOptions) {
  const { scoped: t } = useTranslation((translation) => translation.boxes.photos);
  const sourceLabels = {
    manual: t.sourceManual,
    device: t.sourceDevice,
    cloud: t.sourceCloud,
    mcp: t.sourceMcp,
  };
  const repository = usePhotoRepository();
  const queue = useUploadQueue();
  const entries = useUploadEntries();
  const uploads = useUploadActions();
  const moveId = useCurrentMove().id;
  const { userId } = useMoves();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [error, setError] = useState<string | null>(null);
  const countChanged = useRef(onCountChange);
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ id: string; text: string } | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const { boxCode, itemId } = target;

  const fetchPhotos = useCallback(
    () =>
      repository
        ?.list({ boxCode, ...(itemId ? { itemId } : {}) })
        .then((photos) => {
          setLoad({ status: 'ready', photos });
        })
        .catch(() => {
          setLoad({ status: 'error' });
        }),
    [repository, boxCode, itemId],
  );

  useEffect(() => {
    void fetchPhotos();
  }, [fetchPhotos]);

  useEffect(() => {
    countChanged.current = onCountChange;
  }, [onCountChange]);

  // Foto da fila chegou ao Firestore (mesmo enviada enquanto esta tela estava fechada): recarrega.
  useEffect(
    () =>
      queue?.onCompleted((job) => {
        if (job.kind !== 'photo' || job.moveId !== moveId || job.boxCode !== boxCode) return;
        if ((job.itemId ?? null) !== (itemId ?? null)) return;
        void repository
          ?.list({ boxCode, ...(itemId ? { itemId } : {}) })
          .then((photos) => {
            setLoad({ status: 'ready', photos });
            countChanged.current?.(photos.length);
          })
          .catch(() => undefined);
      }),
    [queue, repository, moveId, boxCode, itemId],
  );

  const photos = load.status === 'ready' ? load.photos : NO_MEDIA;
  const mediaUrls = useMediaUrls(photos, repository);
  const update = (next: Photo[]) => {
    setLoad({ status: 'ready', photos: next });
    onCountChange?.(next.length);
  };

  /** Cada foto entra na fila global na hora (salva no aparelho); o botão nunca trava. */
  function addFiles(files: File[]) {
    if (!queue || !userId || locked) return;
    setError(null);
    for (const file of files) {
      queue
        .enqueue({
          kind: 'photo',
          moveId,
          boxCode,
          itemId,
          blob: file,
          contentType: file.type,
          fileName: file.name,
          uploadedBy: userId,
        })
        .catch(() => {
          setError(t.uploadError);
        });
    }
  }

  const pending = entries
    .filter(
      (entry) =>
        entry.job.kind === 'photo' &&
        entry.job.moveId === moveId &&
        entry.job.boxCode === boxCode &&
        (entry.job.itemId ?? null) === (itemId ?? null),
    )
    .reverse();
  /** Mais recentes primeiro (o que acabou de ser tirado aparece no topo). */
  const newestFirst = [...photos].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const open = photos.find((photo) => photo.id === openId) ?? null;
  const description = open && draft?.id === open.id ? draft.text : (open?.description ?? '');

  async function saveDescription() {
    if (!repository || !open) return;
    const value = normalizeDescription(description);
    try {
      await repository.describe(target, open.id, value);
      update(
        photos.map((photo) =>
          photo.id === open.id
            ? {
                ...photo,
                description: value,
                describedBy: value ? 'user' : null,
                describedSource: null,
              }
            : photo,
        ),
      );
      setDraft(null);
      setFeedback(t.saved);
    } catch {
      setFeedback(t.saveError);
    }
  }

  async function clearText(id: string, field: PhotoTextField) {
    if (!repository) return;
    try {
      await repository.clearText(target, id, field);
      setLoad((current) =>
        current.status === 'ready'
          ? {
              ...current,
              photos: current.photos.map((photo) => {
                if (photo.id !== id) return photo;
                return field === 'description'
                  ? { ...photo, description: null, describedBy: null, describedSource: null }
                  : { ...photo, extractedText: null, extractedBy: null, extractedSource: null };
              }),
            }
          : current,
      );
      if (field === 'description') setDraft((current) => (current?.id === id ? null : current));
      setError(null);
      setFeedback(t.textCleared);
    } catch {
      setError(t.saveError);
    }
  }

  async function removeOpen() {
    if (!repository || !open || !window.confirm(t.confirmRemove)) return;
    try {
      await repository.remove(target, open);
      setOpenId(null);
      update(photos.filter((photo) => photo.id !== open.id));
    } catch {
      setFeedback(t.saveError);
    }
  }

  return {
    t,
    available: repository !== null && queue !== null,
    locked,
    status: load.status,
    count: photos.length + pending.length,
    error,
    addFiles,
    pending: pending.map((entry) => ({
      id: entry.job.id,
      url: entry.previewUrl,
      alt: uploads.t.pendingPhotoAlt,
      openLabel: uploads.t.pendingPhotoAlt,
      status: uploads.status(entry),
      fields: [],
      canRetry: uploads.canRetry(entry),
      retry: () => {
        uploads.retry(entry);
      },
      discard: () => {
        uploads.discard(entry);
      },
    })),
    retryLabel: uploads.t.retry,
    discardLabel: uploads.t.discard,
    cards: newestFirst.map((photo, index) => ({
      id: photo.id,
      url: mediaUrls?.[photo.id] ?? null,
      alt: photo.description ?? t.photoAlt(newestFirst.length - index),
      openLabel: t.openPhoto(newestFirst.length - index),
      onOpen: () => {
        setFeedback(null);
        setOpenId(photo.id);
      },
      fields: [
        {
          id: 'description',
          label: t.descriptionLabel,
          value: photo.description,
          pendingLabel: t.pending,
          source: mediaSourceLabel(photo.describedSource, photo.describedBy, sourceLabels),
          clear: photo.description !== null ? () => void clearText(photo.id, 'description') : null,
          clearLabel: t.clearDescription,
          clearDescription: t.confirmClearDescription,
        },
        {
          id: 'extractedText',
          label: t.extractedTextLabel,
          value: photo.extractedText,
          pendingLabel: t.pending,
          emptyLabel: t.noText,
          source: mediaSourceLabel(photo.extractedSource, photo.extractedBy, sourceLabels),
          clear:
            photo.extractedText !== null ? () => void clearText(photo.id, 'extractedText') : null,
          clearLabel: t.clearExtractedText,
          clearDescription: t.confirmClearExtractedText,
        },
      ],
    })),
    open: open && {
      url: mediaUrls?.[open.id] ?? null,
      alt: open.description ?? t.pendingDescription,
      description,
      descriptionSource: mediaSourceLabel(open.describedSource, open.describedBy, sourceLabels),
      extractedSource: mediaSourceLabel(open.extractedSource, open.extractedBy, sourceLabels),
      pending: open.description === null,
      clearDescription:
        open.description !== null ? () => void clearText(open.id, 'description') : null,
      clearExtractedText:
        open.extractedText !== null ? () => void clearText(open.id, 'extractedText') : null,
      /** Somente leitura; a tela só mostra quando há texto ('' = verificado, sem texto). */
      extractedText: open.extractedText,
    },
    feedback,
    setDescription: (text: string) => {
      if (open) setDraft({ id: open.id, text });
    },
    saveDescription: () => void saveDescription(),
    removeOpen: () => void removeOpen(),
    close: () => {
      setOpenId(null);
      setDraft(null);
    },
  };
}
