import { useCallback, useMemo, useState } from 'react';
import type { ProgressRingItem, ProgressRingRow } from '@design/feedback';
import { packingPaths } from '@/modules/boxes';
import { settingsPaths } from '@/modules/shell';
import { getFirebase } from '@/shared/config/firebase';
import { useTranslation } from '@/shared/i18n';
import { createFirebaseMedia } from '@/shared/media/firebaseMedia';
import { useMediaUrls } from '@/shared/media/useMediaUrls';
import { searchRing } from '../../embeddings/models/searchRing';
import { useEmbeddings } from '../../embeddings/context/embeddingsContext';
import { useAiSettings } from '../../settings/context/aiSettingsContext';
import { useMediaQueues } from '../context/mediaQueuesContext';
import { useQueuePending } from '../hooks/useQueuePending';
import {
  limitEntries,
  numberWithinBox,
  type PendingEntry,
  type QueueSection,
} from '../models/queuePending';

const NONE: readonly string[] = [];
const LAYOUT = { search: 'list', images: 'thumbnails', audio: 'list', reviews: 'list' } as const;

export function useAiQueueIndicators(): ProgressRingItem[] {
  const { scoped: t, current } = useTranslation((translation) => translation.assistant.settings);
  const { scoped: q } = useTranslation((translation) => translation.assistant.queues);
  const embeddings = useEmbeddings();
  const { photoQueue, audioQueue, review } = useMediaQueues();
  const { uid } = useAiSettings();
  const number = new Intl.NumberFormat(current.locale);
  const [open, setOpen] = useState<QueueSection | null>(null);

  const progress = { images: photoQueue, audio: audioQueue, reviews: review }[
    open === 'images' || open === 'audio' || open === 'reviews' ? open : 'reviews'
  ].progress;
  const progressKey =
    open === 'search'
      ? embeddings.status.pendingBoxes.join(',')
      : `${progress.processed}/${progress.total}/${progress.failed}`;
  const pending = useQueuePending(
    open,
    progressKey,
    open === 'search' ? embeddings.status.pendingBoxes : NONE,
  );
  const { shown, more } = useMemo(() => limitEntries(pending.entries), [pending.entries]);
  const numbers = useMemo(() => numberWithinBox(pending.entries), [pending.entries]);

  const firebase = getFirebase();
  const media = useMemo(
    () => (firebase ? createFirebaseMedia(firebase.storage, firebase.db) : null),
    [firebase],
  );
  const loadBlob = useCallback(
    (entry: PendingEntry) => () => {
      if (!media || !uid || !entry.media) return Promise.reject(new Error('Media unavailable'));
      return media.blob(uid, entry.media);
    },
    [media, uid],
  );
  const thumbnails = useMemo(
    () =>
      open === 'images' ? shown.map((entry) => ({ id: entry.id, loadBlob: loadBlob(entry) })) : [],
    [open, shown, loadBlob],
  );
  const urls = useMediaUrls(thumbnails, thumbnails.map(({ id }) => id).join('|'));

  function row(section: QueueSection, entry: PendingEntry): ProgressRingRow {
    const { boxCode, boxName, itemId } = entry;
    if (section === 'images') {
      const label = itemId ? q.itemPhoto(boxCode) : q.boxPhoto(boxCode);
      return {
        id: entry.id,
        to: itemId ? packingPaths.item(boxCode, itemId) : packingPaths.tab(boxCode, 'fotos'),
        title: boxName ? `${label} · ${boxName}` : label,
        caption: boxCode,
        subtitle: itemId ? q.itemPhotoKind : q.boxPhotoKind,
        thumbnailUrl: urls?.[entry.id],
      };
    }
    if (section === 'audio') {
      const label = q.audioTitle(number.format(numbers.get(entry.id) ?? 1));
      return {
        id: entry.id,
        to: packingPaths.tab(boxCode, 'audios'),
        title: boxCode,
        subtitle: boxName ? `${label} · ${boxName}` : label,
        audio: {
          loadBlob: loadBlob(entry),
          playLabel: q.play(boxCode),
          pauseLabel: q.pause(boxCode),
          errorLabel: q.audioError,
        },
      };
    }
    return {
      id: entry.id,
      to: packingPaths.detail(boxCode),
      title: boxCode,
      subtitle: boxName || undefined,
    };
  }

  const items: ProgressRingItem[] = [];
  function push(section: QueueSection, icon: string, value: number, max: number, count: string) {
    const label = t.headerQueues[section];
    const active = open === section;
    items.push({
      id: section,
      icon,
      value,
      max,
      label,
      count,
      onOpenChange: (next) => {
        setOpen((previous) => (next ? section : previous === section ? null : previous));
      },
      popover: {
        layout: LAYOUT[section],
        rows: active ? shown.map((entry) => row(section, entry)) : [],
        moreLabel: active && more > 0 ? q.more(number.format(more)) : undefined,
        loading: active && pending.loading,
        loadingLabel: q.loading,
        emptyLabel: q.empty,
        settingsTo: `${settingsPaths.ai}?section=${section}`,
        settingsLabel: q.settingsLabel(label),
      },
    });
  }
  function add(section: QueueSection, icon: string, value: number, max: number) {
    if (value < max)
      push(section, icon, value, max, t.headerProgress(number.format(value), number.format(max)));
  }
  const ring = searchRing(embeddings);
  if (ring?.kind === 'download') {
    const knownSize = ring.total > 0;
    const max = knownSize ? ring.total : 1;
    const value = Math.min(ring.loaded, max);
    push(
      'search',
      'search',
      value,
      max,
      knownSize ? t.headerDownload(number.format(Math.floor((value / max) * 100))) : t.modelOpening,
    );
  } else if (ring) {
    add('search', 'search', ring.indexed, ring.total);
  }
  if (photoQueue.canControl)
    add('images', 'image', photoQueue.progress.processed, photoQueue.progress.total);
  if (audioQueue.canControl)
    add('audio', 'audio-lines', audioQueue.progress.processed, audioQueue.progress.total);
  // Only while reviews can actually run; the settings tab explains why they are blocked or paused.
  if (review.canControl && review.ready && !review.paused)
    add('reviews', 'clipboard-check', review.progress.processed, review.progress.total);
  return items;
}
