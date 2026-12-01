import { readLocalCollection, syncStamp } from '@/shared/config/firestoreLocalFirst';
import { readMediaSource } from '@nossa-mudanca/app-tools';
import {
  collection,
  doc,
  increment,
  writeBatch,
  type Firestore,
  type WriteBatch,
} from 'firebase/firestore';
import type { FirebaseStorage } from 'firebase/storage';
import {
  createFirebaseMedia,
  mediaDownloadFields,
  type MediaDownloadFields,
} from '@/shared/media/firebaseMedia';
import { photoCollectionPath, type Photo, type PhotoTarget } from '../models/photo';
import { aiReviewPendingFields } from '../../packing/services/aiReviewFields';
import { clearMediaTextFields } from '../../packing/services/mediaTextFields';
import { contributionFields } from '../../packing/services/contributionFields';
import type { PhotoRepository } from './photoRepository';

/** Documento de foto (ver docs/data-model.md). */
interface PhotoDocument extends MediaDownloadFields {
  storagePath: string;
  contentType: string;
  /** Tamanho do arquivo; fotos antigas não têm. */
  sizeBytes?: number;
  width?: number;
  height?: number;
  description?: string | null;
  describedBy?: 'user' | 'ai';
  describedAt?: string;
  describedSource?: unknown;
  extractedText?: string | null;
  extractedBy?: 'user' | 'ai';
  extractedAt?: string;
  extractedSource?: unknown;
  uploadedBy: string;
  createdAt: string;
  /** Exclusão lógica (MCP): fotos com deletedAt não aparecem. */
  deletedAt?: string;
  deletedBy?: string;
}

export function createFirestorePhotoRepository(
  db: Firestore,
  storage: FirebaseStorage,
  moveId: string,
  userId: string,
  now: () => string = () => new Date().toISOString(),
): PhotoRepository {
  const media = createFirebaseMedia(storage, db);
  const photos = (target: PhotoTarget) => {
    const [first = '', ...rest] = photoCollectionPath(moveId, target);
    return collection(db, first, ...rest);
  };
  /** Documento que guarda o `photoCount` (item ou caixa). */
  const owner = (target: PhotoTarget) =>
    target.itemId
      ? doc(db, 'moves', moveId, 'boxes', target.boxCode, 'items', target.itemId)
      : doc(db, 'moves', moveId, 'boxes', target.boxCode);
  const box = (target: PhotoTarget) => doc(db, 'moves', moveId, 'boxes', target.boxCode);
  /** Contador da foto e, no documento da caixa, a revisão da IA volta a pendente. */
  const updateCounters = (batch: WriteBatch, target: PhotoTarget, delta: 1 | -1) => {
    const at = now();
    const count = { photoCount: increment(delta), updatedAt: at, ...syncStamp() };
    const touched = {
      ...contributionFields(userId, at),
      ...aiReviewPendingFields(),
      ...syncStamp(),
    };
    if (target.itemId) {
      batch.update(owner(target), count);
      batch.update(box(target), touched);
    } else {
      batch.update(box(target), { ...count, ...touched });
    }
  };

  const toPhoto = (id: string, data: PhotoDocument, loadBlob: () => Promise<Blob>): Photo => ({
    id,
    storagePath: data.storagePath,
    contentType: data.contentType,
    width: data.width ?? null,
    height: data.height ?? null,
    description: data.description ?? null,
    describedBy: data.describedBy ?? null,
    describedSource: readMediaSource(data.describedSource) ?? null,
    extractedText: data.extractedText ?? null,
    extractedBy: data.extractedBy ?? null,
    extractedSource: readMediaSource(data.extractedSource) ?? null,
    uploadedBy: data.uploadedBy,
    createdAt: data.createdAt,
    loadBlob,
  });

  return {
    list: async (target) => {
      const snapshot = await readLocalCollection(photos(target));
      const list = snapshot.docs.flatMap((item) => {
        const data = item.data() as PhotoDocument;
        if (data.deletedAt) {
          void media.forget(data.storagePath);
          return [];
        }
        const asset = {
          path: item.ref.path,
          storagePath: data.storagePath,
          contentType: data.contentType,
          ...mediaDownloadFields(item.data()),
        };
        return [toPhoto(item.id, data, () => media.blob(userId, asset))];
      });
      return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    describe: async (target, photoId, description) => {
      const at = now();
      const batch = writeBatch(db);
      batch.update(
        doc(photos(target), photoId),
        description
          ? {
              description,
              describedBy: 'user',
              updatedAt: at,
              ...syncStamp(),
              describedAt: at,
              describedSource: { via: 'manual', at },
            }
          : {
              description: null,
              describedBy: null,
              describedAt: null,
              describedSource: null,
              updatedAt: at,
              ...syncStamp(),
            },
      );
      batch.update(box(target), { ...contributionFields(userId, at), ...syncStamp() });
      await batch.commit();
    },
    clearText: async (target, photoId, field) => {
      const at = now();
      const batch = writeBatch(db);
      batch.update(doc(photos(target), photoId), clearMediaTextFields(field, at));
      batch.update(box(target), {
        ...contributionFields(userId, at),
        ...aiReviewPendingFields(),
        ...syncStamp(),
      });
      await batch.commit();
    },
    remove: async (target, photo) => {
      const at = now();
      const batch = writeBatch(db);
      batch.update(doc(photos(target), photo.id), {
        deleted: true,
        deletedAt: at,
        updatedAt: at,
        deletedBy: userId,
        ...syncStamp(),
      });
      updateCounters(batch, target, -1);
      await batch.commit();
      await media.forget(photo.storagePath);
    },
  };
}
