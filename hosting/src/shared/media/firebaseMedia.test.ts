import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Firestore } from 'firebase/firestore';
import type { FirebaseStorage } from 'firebase/storage';
import { createFirebaseMedia, type MediaAsset } from './firebaseMedia';
import { clearCachedMedia } from './mediaCache';

const stubs = vi.hoisted(() => ({
  getDownloadURL: vi.fn(),
  getMetadata: vi.fn(),
  update: vi.fn(),
  docData: vi.fn(),
}));
vi.mock('firebase/storage', () => ({
  ref: (_storage: unknown, path?: string) => ({
    bucket: 'test.firebasestorage.app',
    fullPath: path,
  }),
  getDownloadURL: stubs.getDownloadURL,
  getMetadata: stubs.getMetadata,
}));
vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, path: string) => path,
  runTransaction: async (_db: unknown, callback: (tx: unknown) => Promise<void>) =>
    callback({
      get: () => Promise.resolve({ data: stubs.docData }),
      update: stubs.update,
    }),
}));
vi.mock('@/shared/config/firestoreLocalFirst', () => ({
  syncStamp: () => ({ syncedAt: 'server' }),
}));

// CacheStorage is not exposed in Node; mimic URL matching and read clones, like the browser.
function cacheStorage() {
  const stores = new Map<string, Map<string, Response>>();
  const keys = (store: Map<string, Response>, key: string, ignoreSearch = false) =>
    [...store.keys()].filter((url) =>
      ignoreSearch ? url.split('?')[0] === key.split('?')[0] : url === key,
    );
  return {
    open(name: string) {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name)!;
      return Promise.resolve({
        put: (key: string, response: Response) => {
          store.set(key, response.clone());
          return Promise.resolve();
        },
        match: (key: string) => Promise.resolve(store.get(key)?.clone()),
        keys: (key: string, options: CacheQueryOptions) =>
          Promise.resolve(keys(store, key, options.ignoreSearch).map((url) => new Request(url))),
        delete: (key: string | Request, options?: CacheQueryOptions) =>
          Promise.resolve(
            keys(store, typeof key === 'string' ? key : key.url, options?.ignoreSearch)
              .map((url) => store.delete(url))
              .some(Boolean),
          ),
      });
    },
    match: (key: string, options: MultiCacheQueryOptions) =>
      Promise.resolve(
        stores
          .get(options.cacheName ?? '')
          ?.get(key)
          ?.clone(),
      ),
    delete: (name: string) => Promise.resolve(stores.delete(name)),
    has: (name: string) => Promise.resolve(stores.has(name)),
  };
}

const path = 'moves/m/boxes/CX-001/photos/p';
const storagePath = `${path}.jpg`;
const bucket = 'test.firebasestorage.app';
const downloadUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodeURIComponent(storagePath)}?alt=media&token=test`;
const legacy: MediaAsset = { path, storagePath, contentType: 'image/jpeg' };
const asset = { ...legacy, downloadUrl, storageGeneration: '1' };
const db = {} as unknown as Firestore;
const storage = {} as FirebaseStorage;
const create = (uid = 'member') => createFirebaseMedia(storage, db, { currentUid: () => uid });
const fetchMedia = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('caches', cacheStorage());
  vi.stubGlobal('fetch', fetchMedia);
  fetchMedia.mockImplementation(() => Promise.resolve(new Response('image')));
  stubs.getDownloadURL.mockResolvedValue(downloadUrl);
  stubs.getMetadata.mockResolvedValue({ generation: '1' });
  stubs.docData.mockReturnValue(legacy);
});
afterEach(() => vi.unstubAllGlobals());

describe('shared box media cache', () => {
  it('downloads a version once across concurrent consumers and reloads, with no Storage metadata requests', async () => {
    const users = await Promise.all([
      create().blob('member', asset),
      create().blob('member', asset),
      create().blob('member', asset),
    ]);
    expect(await Promise.all(users.map((blob) => blob.text()))).toEqual([
      'image',
      'image',
      'image',
    ]);
    expect((await create().blob('member', asset)).type).toBe('image/jpeg');
    expect(fetchMedia).toHaveBeenCalledTimes(1);
    expect(stubs.getDownloadURL).not.toHaveBeenCalled();
    expect(stubs.getMetadata).not.toHaveBeenCalled();
  });

  it('resolves and backfills legacy media, reusing Workbox bytes when available', async () => {
    await (await caches.open('storage-media')).put(downloadUrl, new Response('old workbox'));
    expect(await (await create().blob('member', legacy)).text()).toBe('old workbox');
    expect(stubs.getDownloadURL).toHaveBeenCalledOnce();
    expect(stubs.update).toHaveBeenCalledWith(path, {
      downloadUrl,
      storageGeneration: '1',
      syncedAt: 'server',
    });
    expect(fetchMedia).not.toHaveBeenCalled();
    expect(await (await create().blob('member', asset)).text()).toBe('old workbox');
    expect(await caches.match(downloadUrl, { cacheName: 'storage-media' })).toBeUndefined();
  });

  it('uses original upload bytes offline, and refetches after replacement, deletion, or explicit clearing', async () => {
    const media = create();
    await media.seed(storagePath, '1', new Blob(['uploaded']));
    expect(await (await media.blob('member', { ...legacy, storageGeneration: '1' })).text()).toBe(
      'uploaded',
    );
    expect(fetchMedia).not.toHaveBeenCalled();
    await media.blob('member', { ...asset, storageGeneration: '2' });
    expect(fetchMedia).toHaveBeenCalledTimes(1);
    await media.forget(storagePath);
    await media.blob('member', asset);
    expect(fetchMedia).toHaveBeenCalledTimes(2);
    await clearCachedMedia();
    await media.blob('member', asset);
    expect(fetchMedia).toHaveBeenCalledTimes(3);
  });

  it('rejects stale account references and never fetches untrusted URLs', async () => {
    await expect(create('other').blob('member', asset)).rejects.toThrow('Unauthorized');
    await expect(
      create().blob('member', { ...asset, storagePath: storagePath.replace('/m/', '/other/') }),
    ).rejects.toThrow('Unauthorized');
    stubs.getDownloadURL.mockRejectedValueOnce(new Error('storage/unauthorized'));
    await expect(
      create().blob('member', { ...asset, downloadUrl: 'https://other.example/photo' }),
    ).rejects.toThrow('storage/unauthorized');
    expect(fetchMedia).not.toHaveBeenCalled();
  });

  it('does not store failed or partial responses', async () => {
    fetchMedia.mockResolvedValueOnce(new Response('partial', { status: 206 }));
    await expect(create().blob('member', asset)).rejects.toThrow('(206)');
    expect(await (await create().blob('member', asset)).text()).toBe('image');
    expect(fetchMedia).toHaveBeenCalledTimes(2);
  });
});
