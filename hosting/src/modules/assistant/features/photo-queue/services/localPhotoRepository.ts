import { contentChanged } from '@nossa-mudanca/app-tools';
import {
  collection,
  doc,
  getDocsFromServer,
  runTransaction,
  type Firestore,
} from 'firebase/firestore';
import { NANO_MODEL } from '../../nano/services/nanoModel';

export interface PhotoCandidate {
  path: string;
  boxPath: string;
  ownerPath: string;
  storagePath: string;
  contentType: string;
}

export interface PhotoAnalysis {
  description: string;
  extractedText: string;
}

interface PhotoFields {
  deletedAt?: string;
  storagePath?: string;
  contentType?: string;
  description?: string | null;
  extractedText?: string | null;
}

export function nanoPhotoPatch(photo: PhotoFields, result: PhotoAnalysis, now: string) {
  if (photo.deletedAt || (photo.description != null && photo.extractedText != null)) return null;
  return {
    model: NANO_MODEL,
    ...(photo.description == null
      ? { description: result.description, describedBy: 'ai', describedAt: now }
      : {}),
    ...(photo.extractedText == null
      ? { extractedText: result.extractedText, extractedBy: 'ai', extractedAt: now }
      : {}),
  };
}

export function createLocalPhotoRepository(db: Firestore, moveId: string) {
  return {
    async list(signal: AbortSignal) {
      const pending: PhotoCandidate[] = [];
      const readOwner = async (boxPath: string, ownerPath: string, count: unknown) => {
        if (count === 0) return;
        signal.throwIfAborted();
        const photos = await getDocsFromServer(collection(db, ownerPath, 'photos'));
        for (const photo of photos.docs) {
          const fields = photo.data() as PhotoFields;
          if (fields.deletedAt || !fields.storagePath || !fields.contentType) continue;
          if (fields.description == null || fields.extractedText == null) {
            pending.push({
              path: photo.ref.path,
              boxPath,
              ownerPath,
              storagePath: fields.storagePath,
              contentType: fields.contentType,
            });
          }
        }
      };
      const boxes = await getDocsFromServer(collection(db, 'moves', moveId, 'boxes'));
      for (const box of boxes.docs) {
        signal.throwIfAborted();
        const data = box.data();
        if (data.deletedAt) continue;
        await readOwner(box.ref.path, box.ref.path, data.photoCount);
        if (data.itemCount === 0) continue;
        signal.throwIfAborted();
        const items = await getDocsFromServer(collection(box.ref, 'items'));
        for (const item of items.docs) {
          const fields = item.data();
          if (!fields.deletedAt) await readOwner(box.ref.path, item.ref.path, fields.photoCount);
        }
      }
      return pending;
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
        if (data?.storagePath !== candidate.storagePath) return;
        const now = new Date().toISOString();
        const patch = nanoPhotoPatch(data, result, now);
        if (!patch) return;
        tx.update(photo, patch);
        tx.update(box, contentChanged(now));
      });
    },
  };
}
