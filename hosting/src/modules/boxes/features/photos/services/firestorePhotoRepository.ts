import { readMediaSource } from '@nossa-mudanca/app-tools';
import {
  collection,
  doc,
  getDocs,
  increment,
  writeBatch,
  type Firestore,
  type WriteBatch,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, type FirebaseStorage } from 'firebase/storage';
import { photoCollectionPath, type Photo, type PhotoTarget } from '../models/photo';
import { aiReviewPendingFields } from '../../packing/services/aiReviewFields';
import { contributionFields } from '../../packing/services/contributionFields';
import type { PhotoRepository } from './photoRepository';

/** Documento de foto (ver docs/data-model.md). */
interface PhotoDocument {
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
    const count = { photoCount: increment(delta) };
    const touched = { ...contributionFields(userId, now()), ...aiReviewPendingFields() };
    if (target.itemId) {
      batch.update(owner(target), count);
      batch.update(box(target), touched);
    } else {
      batch.update(box(target), { ...count, ...touched });
    }
  };

  const toPhoto = (id: string, data: PhotoDocument, url: string | null): Photo => ({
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
    url,
  });

  return {
    list: async (target) => {
      const snapshot = await getDocs(photos(target));
      const list = await Promise.all(
        snapshot.docs
          .filter((item) => !(item.data() as PhotoDocument).deletedAt)
          .map(async (item) => {
            const data = item.data() as PhotoDocument;
            const url = await getDownloadURL(ref(storage, data.storagePath)).catch(() => null);
            return toPhoto(item.id, data, url);
          }),
      );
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
              describedAt: at,
              describedSource: { via: 'manual', at },
            }
          : { description: null, describedBy: null, describedAt: null, describedSource: null },
      );
      batch.update(box(target), contributionFields(userId, now()));
      await batch.commit();
    },
    remove: async (target, photo) => {
      await deleteObject(ref(storage, photo.storagePath)).catch(() => undefined);
      const batch = writeBatch(db);
      batch.delete(doc(photos(target), photo.id));
      updateCounters(batch, target, -1);
      await batch.commit();
    },
  };
}
