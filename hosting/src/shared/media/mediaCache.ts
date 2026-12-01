/** Byte store only: neither download URLs nor Authorization headers become cache keys. */
const CACHE_NAME = 'box-media-bytes-v1';
const LEGACY_BYTES = 'storage-media';
const LEGACY_CACHES = [LEGACY_BYTES, 'storage-metadata'];
const CACHE_LOCK = 'nossa-mudanca:media-cache';
const inflight = new Map<string, Promise<unknown>>();

export const MAX_MEDIA_BYTES = 100 * 1024 * 1024;

// These secure-context APIs are optional at runtime (including in Vitest/Node).
const browser: { caches?: CacheStorage; location?: Location; navigator?: { locks?: LockManager } } =
  globalThis;

function cacheKey(bucket: string, path: string) {
  return new URL(
    `/__local-media/${encodeURIComponent(bucket)}/${path.split('/').map(encodeURIComponent).join('/')}`,
    browser.location?.origin ?? 'https://local.invalid',
  );
}

function versionKey(bucket: string, path: string, generation: string) {
  const key = cacheKey(bucket, path);
  key.searchParams.set('generation', generation);
  return key.href;
}

export async function readCachedMedia(bucket: string, path: string, generation: string) {
  const cache = await browser.caches?.open(CACHE_NAME);
  return (await cache?.match(versionKey(bucket, path, generation)))?.blob();
}

export async function readLegacyMedia(url: string) {
  const response = await browser.caches?.match(url, { cacheName: LEGACY_BYTES });
  return response?.status === 200 ? response.blob() : undefined;
}

export async function removeLegacyMedia(bucket: string, path: string) {
  if (!browser.caches || !(await caches.has(LEGACY_BYTES))) return;
  const cache = await caches.open(LEGACY_BYTES);
  const object = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent(path)}`;
  await cache.delete(object, { ignoreSearch: true });
}

export async function writeCachedMedia(
  bucket: string,
  path: string,
  generation: string,
  blob: Blob,
) {
  const cache = await browser.caches?.open(CACHE_NAME);
  if (!cache) return;
  await cache.put(
    versionKey(bucket, path, generation),
    new Response(blob, {
      headers: { 'content-length': String(blob.size) },
    }),
  );
}

export async function pruneCachedMedia(bucket: string, path: string, keep?: string) {
  if (!browser.caches || !(await caches.has(CACHE_NAME))) return;
  const cache = await caches.open(CACHE_NAME);
  const key = cacheKey(bucket, path);
  const entries = await cache.keys(key.href, { ignoreSearch: true });
  await Promise.all(
    entries
      .filter((entry) => !keep || entry.url !== versionKey(bucket, path, keep))
      .map((entry) => cache.delete(entry)),
  );
}

/** One writer/download per object across tabs; every waiter checks the cache after acquiring. */
export function withMediaLock<T>(bucket: string, path: string, run: () => Promise<T>): Promise<T> {
  const key = cacheKey(bucket, path).href;
  const start = () => {
    const locks = browser.navigator?.locks;
    return locks
      ? (locks.request(CACHE_LOCK, { mode: 'shared' }, () =>
          locks.request(key, () => run()),
        ) as Promise<T>)
      : run();
  };
  const operation = (inflight.get(key) ?? Promise.resolve()).catch(() => undefined).then(start);
  inflight.set(key, operation);
  const release = () => {
    if (inflight.get(key) === operation) inflight.delete(key);
  };
  void operation.then(release, release);
  return operation;
}

export async function clearCachedMedia() {
  const clear = async () => {
    if (!browser.caches) return;
    await Promise.all([CACHE_NAME, ...LEGACY_CACHES].map((name) => caches.delete(name)));
  };
  if (browser.navigator?.locks) await navigator.locks.request(CACHE_LOCK, clear);
  else {
    await Promise.allSettled(inflight.values());
    await clear();
  }
}
