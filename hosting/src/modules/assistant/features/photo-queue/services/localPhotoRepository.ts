import { readLocalCollection, syncStamp } from '@/shared/config/firestoreLocalFirst';
import { contentChanged, type MediaSource } from '@nossa-mudanca/app-tools';
import { mediaDownloadFields, type MediaDownloadFields } from '@/shared/media/firebaseMedia';
import { NANO_MODEL } from '../../nano/services/nanoModel';
import { collection, doc, runTransaction, type Firestore } from 'firebase/firestore';

export interface PhotoCandidate extends MediaDownloadFields {
  path: string;
  boxPath: string;
  ownerPath: string;
  storagePath: string;
  contentType: string;
  reprocessId?: string;
}

export interface PhotoAnalysis {
  description: string;
  extractedText: string;
  model: string;
}

interface PhotoFields extends MediaDownloadFields {
  deletedAt?: string;
  storagePath?: string;
  contentType?: string;
  description?: string | null;
  extractedText?: string | null;
  reprocessId?: string;
}

export function photoAnalysisPatch(photo: PhotoFields, result: PhotoAnalysis, now: string) {
  if (photo.deletedAt || (photo.description != null && photo.extractedText != null)) return null;
  const source: MediaSource = {
    via: result.model === NANO_MODEL ? 'device' : 'cloud',
    model: result.model,
    at: now,
  };
  return {
    model: result.model,
    ...(photo.description == null
      ? {
          description: result.description,
          describedBy: 'ai',
          describedAt: now,
          describedSource: source,
        }
      : {}),
    ...(photo.extractedText == null
      ? {
          extractedText: result.extractedText,
          extractedBy: 'ai',
          extractedAt: now,
          extractedSource: source,
        }
      : {}),
  };
}

export function createLocalPhotoRepository(db: Firestore, moveId: string) {
  return {
    async list(signal: AbortSignal) {
      let complete = true;
      const pending: PhotoCandidate[] = [];
      const readOwner = async (boxPath: string, ownerPath: string, count: unknown) => {
        if (count === 0) return;
        signal.throwIfAborted();
        const ref = collection(db, ownerPath, 'photos');
        const photos = await readLocalCollection(ref, ref.path, { signal });
        complete &&= !photos.metadata.fromCache && !photos.metadata.hasPendingWrites;
        for (const photo of photos.docs) {
          const fields = photo.data() as PhotoFields;
          if (fields.deletedAt || !fields.storagePath || !fields.contentType) continue;
          if (fields.description == null || fields.extractedText == null) {
            pending.push({
              path: photo.ref.path,
              ...(fields.reprocessId ? { reprocessId: fields.reprocessId } : {}),
              boxPath,
              ownerPath,
              storagePath: fields.storagePath,
              contentType: fields.contentType,
              ...mediaDownloadFields(photo.data()),
            });
          }
        }
      };
      const ref = collection(db, 'moves', moveId, 'boxes');
      const boxes = await readLocalCollection(ref, ref.path, { signal });
      complete &&= !boxes.metadata.fromCache && !boxes.metadata.hasPendingWrites;
      for (const box of boxes.docs) {
        signal.throwIfAborted();
        const data = box.data();
        if (data.deletedAt) continue;
        await readOwner(box.ref.path, box.ref.path, data.photoCount);
        if (data.itemCount === 0) continue;
        signal.throwIfAborted();
        const ref = collection(box.ref, 'items');
        const items = await readLocalCollection(ref, ref.path, { signal });
        complete &&= !items.metadata.fromCache && !items.metadata.hasPendingWrites;
        for (const item of items.docs) {
          const fields = item.data();
          if (!fields.deletedAt) await readOwner(box.ref.path, item.ref.path, fields.photoCount);
        }
      }
      return { items: pending, complete };
    },
    async save(candidate: PhotoCandidate, result: PhotoAnalysis, signal: AbortSignal) {
      const photo = doc(db, candidate.path);
      const box = doc(db, candidate.boxPath);
      return runTransaction(db, async (tx) => {
        signal.throwIfAborted();
        const [saved, parent, owner] = await Promise.all([
          tx.get(photo),
          tx.get(box),
          candidate.boxPath === candidate.ownerPath ? null : tx.get(doc(db, candidate.ownerPath)),
        ]);
        signal.throwIfAborted();
        if (
          !parent.exists() ||
          parent.data().deletedAt ||
          (owner && (!owner.exists() || owner.data().deletedAt))
        )
          return;
        const data = saved.data() as PhotoFields | undefined;
        if (
          data?.storagePath !== candidate.storagePath ||
          data.reprocessId !== candidate.reprocessId ||
          (candidate.storageGeneration && data.storageGeneration !== candidate.storageGeneration)
        )
          return;
        const now = new Date().toISOString();
        const patch = photoAnalysisPatch(data, result, now);
        if (!patch) return;
        tx.update(photo, { ...patch, updatedAt: now, ...syncStamp() });
        tx.update(box, { ...contentChanged(now), ...syncStamp() });
      });
    },
  };
}
