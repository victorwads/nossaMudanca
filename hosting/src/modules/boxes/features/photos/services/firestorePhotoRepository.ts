import {
  collection,
  doc,
  getDocs,
  increment,
  writeBatch,
  type Firestore,
  type WriteBatch,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
  type FirebaseStorage,
} from 'firebase/storage';
import {
  photoCollectionPath,
  photoExtension,
  photoStoragePath,
  type Photo,
  type PhotoTarget,
} from '../models/photo';
import { aiReviewPendingFields } from '../../packing/services/aiReviewFields';
import { readImageSize } from './imageSize';
import type { PhotoRepository } from './photoRepository';

/** Cada upload tem caminho novo: o arquivo nunca muda e pode ficar em cache para sempre. */
const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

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
  extractedText?: string | null;
  extractedBy?: 'user' | 'ai';
  extractedAt?: string;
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
    if (target.itemId) {
      batch.update(owner(target), count);
      batch.update(box(target), aiReviewPendingFields());
    } else {
      batch.update(box(target), { ...count, ...aiReviewPendingFields() });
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
    extractedText: data.extractedText ?? null,
    extractedBy: data.extractedBy ?? null,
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
      return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    },
    add: async (target, file) => {
      // Arquivo original, sem redimensionar nem recomprimir.
      const contentType = file.type || 'application/octet-stream';
      const name = file instanceof File ? file.name : '';
      const size = await readImageSize(file);
      const photoRef = doc(photos(target));
      const storagePath = photoStoragePath(
        moveId,
        target,
        photoRef.id,
        photoExtension(name, contentType),
      );
      const fileRef = ref(storage, storagePath);
      await uploadBytes(fileRef, file, { contentType, cacheControl: IMMUTABLE_CACHE_CONTROL });
      const data: PhotoDocument = {
        storagePath,
        contentType,
        sizeBytes: file.size,
        ...(size ?? {}),
        description: null,
        uploadedBy: userId,
        createdAt: now(),
      };
      const batch = writeBatch(db);
      batch.set(photoRef, data);
      updateCounters(batch, target, 1);
      await batch.commit();
      return toPhoto(photoRef.id, data, await getDownloadURL(fileRef));
    },
    describe: async (target, photoId, description) => {
      const batch = writeBatch(db);
      batch.update(
        doc(photos(target), photoId),
        description
          ? { description, describedBy: 'user', describedAt: now() }
          : { description: null },
      );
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
