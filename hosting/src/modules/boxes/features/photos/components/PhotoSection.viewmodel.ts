import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { usePhotoRepository } from '../context/photoRepositoryContext';
import { normalizeDescription, type Photo, type PhotoTarget } from '../models/photo';

type Load = { status: 'loading' } | { status: 'ready'; photos: Photo[] } | { status: 'error' };

export interface PhotoSectionOptions {
  target: PhotoTarget;
  /** Avisa o novo total de fotos (para atualizar contadores na tela). */
  onCountChange?: (count: number) => void;
}

export function usePhotoSectionViewModel({ target, onCountChange }: PhotoSectionOptions) {
  const { scoped: t } = useTranslation((translation) => translation.boxes.photos);
  const repository = usePhotoRepository();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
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

  const photos = load.status === 'ready' ? load.photos : [];
  const update = (next: Photo[]) => {
    setLoad({ status: 'ready', photos: next });
    onCountChange?.(next.length);
  };

  async function addFiles(files: File[]) {
    if (!repository) return;
    setError(null);
    setUploading((count) => count + files.length);
    let current = photos;
    for (const file of files) {
      try {
        const photo = await repository.add(target, file);
        current = [...current, photo];
        update(current);
      } catch {
        setError(t.uploadError);
      } finally {
        setUploading((count) => count - 1);
      }
    }
  }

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
            ? { ...photo, description: value, describedBy: value ? 'user' : null }
            : photo,
        ),
      );
      setDraft(null);
      setFeedback(t.saved);
    } catch {
      setFeedback(t.saveError);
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

  const sourceLabel = (by: 'user' | 'ai' | null) =>
    by === 'ai' ? t.byAi : by === 'user' ? t.byYou : null;

  return {
    t,
    available: repository !== null,
    status: load.status,
    count: photos.length,
    uploading: uploading > 0,
    error,
    addFiles: (files: File[]) => void addFiles(files),
    cards: photos.map((photo, index) => ({
      id: photo.id,
      url: photo.url,
      alt: photo.description ?? t.photoAlt(index + 1),
      openLabel: t.openPhoto(index + 1),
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
          source: sourceLabel(photo.describedBy),
        },
        {
          id: 'extractedText',
          label: t.extractedTextLabel,
          value: photo.extractedText,
          pendingLabel: t.pending,
          emptyLabel: t.noText,
          source: sourceLabel(photo.extractedBy),
        },
      ],
    })),
    open: open && {
      url: open.url,
      alt: open.description ?? t.pendingDescription,
      description,
      pending: open.description === null,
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
