import { useEffect, useState } from 'react';
import { formatMegabytes } from '@/shared/format/bytes';
import { useTranslation } from '@/shared/i18n';
import type { DeviceStorageUsage } from '../models/deviceStorage';
import { deviceStorageService } from '../services/deviceStorageService';

type DeviceState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; usage: DeviceStorageUsage };

export function useStorageViewModel() {
  const { scoped: t, current } = useTranslation((translation) => translation.shell.settings);
  const [device, setDevice] = useState<DeviceState>({ status: 'loading' });
  const [measureToken, setMeasureToken] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);

  useEffect(() => {
    let active = true;
    deviceStorageService.measure().then(
      (usage) => {
        if (active) setDevice({ status: 'ready', usage });
      },
      () => {
        if (active) setDevice({ status: 'error' });
      },
    );
    return () => {
      active = false;
    };
  }, [measureToken]);

  const mb = (bytes: number) => formatMegabytes(bytes, current.locale);

  const usage = device.status === 'ready' ? device.usage : null;
  const deviceLines = usage
    ? [
        usage.usage !== null && usage.quota !== null
          ? t.deviceUsage(mb(usage.usage), mb(usage.quota))
          : t.deviceUsageUnknown,
        t.cachedPhotos(mb(usage.photos)),
        t.cachedAudios(mb(usage.audios)),
        ...(usage.aiModel > 0 ? [t.cachedAiModel(mb(usage.aiModel))] : []),
        t.cachedOther(mb(usage.other)),
      ]
    : [];

  async function clearMedia() {
    if (!window.confirm(t.confirmClearMedia)) return;
    setBusy(true);
    setFeedback(null);
    try {
      await deviceStorageService.clearMediaCaches();
      setFeedback({ text: t.mediaCleared, tone: 'info' });
    } catch {
      setFeedback({ text: t.clearMediaFailed, tone: 'error' });
    } finally {
      setBusy(false);
      setDevice({ status: 'loading' });
      setMeasureToken((value) => value + 1);
    }
  }

  async function clearOffline() {
    if (!window.confirm(t.confirmClearOffline)) return;
    setBusy(true);
    const cleared = await deviceStorageService.clearOfflineData();
    if (!cleared) window.alert(t.clearOfflineFailed);
    deviceStorageService.reload();
  }

  return {
    t,
    measuring: device.status === 'loading',
    measureFailed: device.status === 'error',
    deviceLines,
    busy,
    feedback,
    clearMedia: () => void clearMedia(),
    clearOffline: () => void clearOffline(),
  };
}
