import { clearFirestoreOfflineCache } from '@/shared/config/firebase';
import { classifyCachedEntry, type DeviceStorageUsage } from '../models/deviceStorage';

/**
 * Caches de runtime do service worker com arquivos do Storage (ver vite.config.ts).
 * O precache do app (workbox-precache-*) nunca é apagado aqui.
 */
const MEDIA_CACHES = ['storage-media', 'storage-metadata'];

async function responseSize(response: Response): Promise<number> {
  const header = Number(response.headers.get('content-length'));
  if (Number.isFinite(header) && header > 0) return header;
  try {
    return (await response.blob()).size;
  } catch {
    return 0;
  }
}

async function measureCaches(): Promise<Pick<DeviceStorageUsage, 'photos' | 'audios' | 'other'>> {
  const totals = { photos: 0, audios: 0, other: 0 };
  if (!('caches' in window)) return totals;
  for (const name of await caches.keys()) {
    const cache = await caches.open(name);
    for (const request of await cache.keys()) {
      const response = await cache.match(request);
      if (!response) continue;
      const size = await responseSize(response);
      const kind = classifyCachedEntry(request.url, response.headers.get('content-type'));
      if (kind === 'photo') totals.photos += size;
      else if (kind === 'audio') totals.audios += size;
      else totals.other += size;
    }
  }
  return totals;
}

export const deviceStorageService = {
  measure: async (): Promise<DeviceStorageUsage> => {
    const [estimate, cached] = await Promise.all([
      navigator.storage.estimate().catch(() => null),
      measureCaches(),
    ]);
    return { usage: estimate?.usage ?? null, quota: estimate?.quota ?? null, ...cached };
  },
  clearMediaCaches: async () => {
    if (!('caches' in window)) return;
    await Promise.all(MEDIA_CACHES.map((name) => caches.delete(name)));
  },
  /** Apaga o cache do Firestore; `false` se não conseguiu (ex.: outra aba aberta). */
  clearOfflineData: async (): Promise<boolean> => {
    try {
      await clearFirestoreOfflineCache();
      return true;
    } catch {
      return false;
    }
  },
  /** O Firestore encerrado não pode ser reutilizado: recarrega o app. */
  reload: () => {
    window.location.reload();
  },
};
