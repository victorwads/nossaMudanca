import { getAuth } from 'firebase/auth';
import { doc, runTransaction, type Firestore } from 'firebase/firestore';
import { getDownloadURL, getMetadata, ref, type FirebaseStorage } from 'firebase/storage';
import { firebaseEmulatorPorts, useFirebaseEmulators } from '@/shared/config/env';
import { syncStamp } from '@/shared/config/firestoreLocalFirst';
import {
  MAX_MEDIA_BYTES,
  pruneCachedMedia,
  readCachedMedia,
  readLegacyMedia,
  removeLegacyMedia,
  withMediaLock,
  writeCachedMedia,
} from './mediaCache';
import { observeMediaCache } from './observeMediaCache';

export interface MediaDownloadFields {
  downloadUrl?: string;
  storageGeneration?: string;
}

/** A live media document from an already-authorized move (never a bare chat URL). */
export interface MediaAsset extends MediaDownloadFields {
  path: string;
  storagePath: string;
  contentType: string;
}

export function mediaDownloadFields(data: Record<string, unknown> = {}): MediaDownloadFields {
  return {
    ...(typeof data.downloadUrl === 'string' ? { downloadUrl: data.downloadUrl } : {}),
    ...(typeof data.storageGeneration === 'string'
      ? { storageGeneration: data.storageGeneration }
      : {}),
  };
}

type Download = Required<MediaDownloadFields>;
const STORAGE_ORIGIN = 'https://firebasestorage.googleapis.com';
export const MEDIA_UPLOAD_CACHE_CONTROL = 'private, no-store';

/** A box-code rename preserves the original Storage path, but it never changes move. */
function belongsToDocument(asset: MediaAsset) {
  const [root, moveId, ...documentParts] = asset.path.split('/');
  const kind = documentParts.at(-2);
  if (
    root !== 'moves' ||
    !moveId ||
    documentParts[0] !== 'boxes' ||
    !['photos', 'audios'].includes(kind ?? '')
  )
    return false;
  const [, objectMove, boxes, box, segment, item, mediaFolder, file, ...extra] =
    asset.storagePath.split('/');
  return (
    asset.storagePath.startsWith('moves/') &&
    moveId === objectMove &&
    boxes === 'boxes' &&
    Boolean(box) &&
    ((segment === kind && Boolean(item) && !mediaFolder && !file && !extra.length) ||
      (kind === 'photos' &&
        segment === 'items' &&
        Boolean(item) &&
        mediaFolder === kind &&
        Boolean(file) &&
        !extra.length))
  );
}

function tokenUrl(value: string | undefined, origin: string, bucket: string, path: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    const prefix = `/v0/b/${bucket}/o/`;
    return url.origin === origin &&
      !url.username &&
      !url.password &&
      url.pathname.startsWith(prefix) &&
      decodeURIComponent(url.pathname.slice(prefix.length)) === path &&
      url.searchParams.get('alt') === 'media' &&
      url.searchParams.get('token')
      ? url
      : null;
  } catch {
    return null;
  }
}

function validGeneration(value: string | undefined): value is string {
  return Boolean(value && /^\d+$/.test(value));
}

export function createFirebaseMedia(
  storage: FirebaseStorage,
  db: Firestore,
  options?: {
    origin?: string;
    currentUid?: () => string | null;
  },
) {
  const origin =
    options?.origin ??
    (useFirebaseEmulators && typeof location !== 'undefined'
      ? `http://${location.hostname}:${firebaseEmulatorPorts.storage}`
      : STORAGE_ORIGIN);
  const currentUid = options?.currentUid ?? (() => getAuth(storage.app).currentUser?.uid ?? null);
  const bucket = () => ref(storage).bucket;
  if (typeof window !== 'undefined') observeMediaCache(db, storage);
  const resolved = new Map<string, Download>();

  function assertAuthorized(uid: string, asset: MediaAsset) {
    if (!uid || currentUid() !== uid || !belongsToDocument(asset))
      throw new Error('Unauthorized media reference');
  }

  function stored(asset: MediaAsset): Download | undefined {
    const url = tokenUrl(asset.downloadUrl, origin, bucket(), asset.storagePath);
    return url && validGeneration(asset.storageGeneration)
      ? { downloadUrl: url.href, storageGeneration: asset.storageGeneration }
      : undefined;
  }

  async function resolve(uid: string, asset: MediaAsset, refresh = false): Promise<Download> {
    const key = JSON.stringify([
      uid,
      asset.path,
      asset.storagePath,
      asset.storageGeneration,
      asset.downloadUrl,
    ]);
    const known = !refresh && (resolved.get(key) ?? stored(asset));
    if (known) return known;
    assertAuthorized(uid, asset);
    const object = ref(storage, asset.storagePath);
    const [downloadUrl, metadata] = await Promise.all([
      getDownloadURL(object),
      getMetadata(object),
    ]);
    const download = { downloadUrl, storageGeneration: metadata.generation };
    if (!stored({ ...asset, ...download })) throw new Error('Invalid Storage download metadata');
    assertAuthorized(uid, asset);
    resolved.set(key, download);
    // Compare-and-set: never revive a removed file or overwrite a concurrent replacement.
    void runTransaction(db, async (tx) => {
      const target = doc(db, asset.path);
      const data = (await tx.get(target)).data();
      const current = mediaDownloadFields(data);
      if (
        !data ||
        data.deletedAt ||
        data.storagePath !== asset.storagePath ||
        current.storageGeneration !== asset.storageGeneration ||
        current.downloadUrl !== asset.downloadUrl
      )
        return;
      tx.update(target, { ...download, ...syncStamp() });
    }).catch(() => undefined);
    return download;
  }

  async function downloadBlob(asset: MediaAsset, download: Download) {
    const url = new URL(download.downloadUrl);
    const response = await fetch(url.href, {
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(60_000),
    });
    if (response.status !== 200) return { status: response.status };
    const length = Number(response.headers.get('content-length'));
    if (length >= MAX_MEDIA_BYTES) throw new Error('Media file too large');
    const blob = await response.blob();
    if (blob.size >= MAX_MEDIA_BYTES) throw new Error('Media file too large');
    return {
      status: response.status,
      blob: blob.slice(0, blob.size, asset.contentType || blob.type),
    };
  }

  return {
    async url(uid: string, asset: MediaAsset) {
      assertAuthorized(uid, asset);
      return withMediaLock(bucket(), asset.storagePath, async () => {
        assertAuthorized(uid, asset);
        return (await resolve(uid, asset)).downloadUrl;
      });
    },
    async blob(uid: string, asset: MediaAsset) {
      assertAuthorized(uid, asset);
      const name = bucket();
      return withMediaLock(name, asset.storagePath, async () => {
        assertAuthorized(uid, asset);
        const cached = (version: string) =>
          readCachedMedia(name, asset.storagePath, version).catch(() => undefined);
        const fromCache = validGeneration(asset.storageGeneration)
          ? await cached(asset.storageGeneration)
          : undefined;
        if (fromCache) {
          assertAuthorized(uid, asset);
          return fromCache;
        }
        let download = await resolve(uid, asset);
        let blob = await cached(download.storageGeneration);
        if (blob) {
          assertAuthorized(uid, asset);
          return blob;
        }
        // Reuse original Workbox bytes for immutable legacy objects (not on replacement).
        if (!asset.storageGeneration)
          blob = await readLegacyMedia(download.downloadUrl).catch(() => undefined);
        if (!blob) {
          let result = await downloadBlob(asset, download);
          if ([401, 403, 404].includes(result.status) && stored(asset)) {
            download = await resolve(uid, asset, true);
            const previous = await cached(download.storageGeneration);
            result = previous
              ? { status: 200, blob: previous }
              : await downloadBlob(asset, download);
          }
          blob = result.blob;
          if (!blob) throw new Error(`Storage download failed (${result.status})`);
        }
        assertAuthorized(uid, asset);
        await writeCachedMedia(name, asset.storagePath, download.storageGeneration, blob)
          .then(() => removeLegacyMedia(name, asset.storagePath))
          .catch(() => undefined);
        await pruneCachedMedia(name, asset.storagePath, download.storageGeneration).catch(
          () => undefined,
        );
        return blob;
      });
    },
    /** Read the download token via Storage rules, even immediately after uploading. */
    async uploaded(path: string, generation: string) {
      const downloadUrl = await getDownloadURL(ref(storage, path));
      return validGeneration(generation)
        ? { downloadUrl, storageGeneration: generation }
        : { downloadUrl };
    },
    async seed(path: string, generation: string, blob: Blob) {
      if (!validGeneration(generation)) return;
      const name = bucket();
      await withMediaLock(name, path, async () => {
        await writeCachedMedia(name, path, generation, blob);
        await pruneCachedMedia(name, path, generation);
      }).catch(() => undefined);
    },
    forget(path: string) {
      if (!path) return Promise.resolve();
      const name = bucket();
      return withMediaLock(name, path, async () => {
        await Promise.all([pruneCachedMedia(name, path), removeLegacyMedia(name, path)]);
      }).catch(() => undefined);
    },
  };
}
