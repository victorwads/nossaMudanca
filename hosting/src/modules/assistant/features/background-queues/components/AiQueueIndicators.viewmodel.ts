import type { ProgressRingItem } from '@design/feedback';
import { settingsPaths } from '@/modules/shell';
import { useTranslation } from '@/shared/i18n';
import { useEmbeddings } from '../../embeddings/context/embeddingsContext';
import { useMediaQueues } from '../context/mediaQueuesContext';

export function useAiQueueIndicators(): ProgressRingItem[] {
  const { scoped: t, current } = useTranslation((translation) => translation.assistant.settings);
  const embeddings = useEmbeddings();
  const { photoQueue, audioQueue, review } = useMediaQueues();
  const number = new Intl.NumberFormat(current.locale);
  const items: ProgressRingItem[] = [];
  function add(
    section: 'search' | 'images' | 'audio' | 'reviews',
    icon: string,
    value: number,
    max: number,
  ) {
    if (value >= max) return;
    items.push({
      to: `${settingsPaths.ai}?section=${section}`,
      icon,
      value,
      max,
      label: t.headerQueues[section],
      count: t.headerProgress(number.format(value), number.format(max)),
    });
  }
  const { model } = embeddings;
  if (embeddings.active && model.status === 'loading') {
    const knownSize = model.total > 0;
    const max = knownSize ? model.total : 1;
    const value = Math.min(model.loaded, max);
    items.push({
      to: `${settingsPaths.ai}?section=search`,
      icon: 'search',
      label: t.headerQueues.search,
      value,
      max,
      count: knownSize
        ? t.headerDownload(number.format(Math.floor((value / max) * 100)))
        : t.modelOpening,
    });
  } else if (embeddings.active) {
    add('search', 'search', embeddings.status.indexed, embeddings.status.total);
  }
  if (photoQueue.canControl)
    add('images', 'image', photoQueue.progress.processed, photoQueue.progress.total);
  if (audioQueue.canControl)
    add('audio', 'audio-lines', audioQueue.progress.processed, audioQueue.progress.total);
  if (review.queue.canControl)
    add('reviews', 'clipboard-check', review.queue.progress.processed, review.queue.progress.total);
  return items;
}
