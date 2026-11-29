import { useEffect, useState } from 'react';
import { useCurrentMove } from '@/modules/moves';
import { formatMegabytes } from '@/shared/format/bytes';
import { useTranslation } from '@/shared/i18n';
import { displayBytes, type MediaUsage } from '../models/mediaUsage';
import { mediaUsageService } from '../services/mediaUsageService';

type UsageState =
  | { status: 'loading'; moveId: string }
  | { status: 'error'; moveId: string }
  | { status: 'ready'; moveId: string; usage: MediaUsage };

export function useMediaUsageCardViewModel() {
  const { scoped: t, current } = useTranslation((translation) => translation.boxes.usage);
  const move = useCurrentMove();
  const available = mediaUsageService.available();
  const [state, setState] = useState<UsageState>({ status: 'loading', moveId: move.id });

  useEffect(() => {
    if (!available) return;
    let active = true;
    mediaUsageService.load(move.id).then(
      (usage) => {
        if (active) setState({ status: 'ready', moveId: move.id, usage });
      },
      () => {
        if (active) setState({ status: 'error', moveId: move.id });
      },
    );
    return () => {
      active = false;
    };
  }, [available, move.id]);

  const fresh = state.moveId === move.id ? state : { status: 'loading' as const };
  const mb = (bytes: number) => formatMegabytes(bytes, current.locale);
  const usage = fresh.status === 'ready' ? fresh.usage : null;
  const photos = usage && displayBytes(usage.photos);
  const lines =
    usage && photos
      ? [
          t.photos(usage.photos.count, `${photos.estimated ? '≈ ' : ''}${mb(photos.bytes)}`),
          t.audios(usage.audios.count, mb(usage.audios.bytes)),
          t.total(`${photos.estimated ? '≈ ' : ''}${mb(photos.bytes + usage.audios.bytes)}`),
        ]
      : [];
  const missing = usage?.photos.withoutSize ?? 0;
  const note =
    usage && photos && missing > 0
      ? photos.estimated
        ? t.estimatedNote(missing)
        : t.notCountedNote(missing)
      : null;

  return {
    t,
    visible: available,
    loading: fresh.status === 'loading',
    failed: fresh.status === 'error',
    lines,
    note,
  };
}
