import { doc, increment, runTransaction, type Firestore } from 'firebase/firestore';
import { ref, uploadBytesResumable, type FirebaseStorage } from 'firebase/storage';
import { syncStamp } from '@/shared/config/firestoreLocalFirst';
import { createFirebaseMedia, MEDIA_UPLOAD_CACHE_CONTROL } from '@/shared/media/firebaseMedia';
import { audioCollectionPath } from '../../audios/models/audio';
import { aiReviewPendingFields } from '../../packing/services/aiReviewFields';
import { contributionFields } from '../../packing/services/contributionFields';
import { photoCollectionPath } from '../../photos/models/photo';
import { readImageSize } from '../../photos/services/imageSize';
import { UploadFailure, type StoredUpload } from '../models/upload';
import type { UploadPerformer } from './uploadQueue';

function errorCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
}

function classify(error: unknown): UploadFailure {
  if (error instanceof UploadFailure) return error;
  const code = errorCode(error);
  if (/unauthorized|permission-denied|unauthenticated/.test(code))
    return new UploadFailure('denied');
  return new UploadFailure('failed');
}

function uploadFile(
  storage: FirebaseStorage,
  upload: StoredUpload,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(ref(storage, upload.storagePath), upload.blob, {
      contentType: upload.contentType,
      cacheControl: MEDIA_UPLOAD_CACHE_CONTROL,
    });
    const abort = () => {
      task.cancel();
    };
    signal.addEventListener('abort', abort, { once: true });
    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) onProgress(snapshot.bytesTransferred / snapshot.totalBytes);
      },
      (error) => {
        signal.removeEventListener('abort', abort);
        reject(error);
      },
      () => {
        signal.removeEventListener('abort', abort);
        resolve(task.snapshot.metadata.generation);
      },
    );
  });
}

/** Documento da mídia: mesmos campos que os repositórios de fotos/áudios gravavam. */
async function mediaDocument(upload: StoredUpload): Promise<Record<string, unknown>> {
  const base = {
    storagePath: upload.storagePath,
    contentType: upload.contentType,
    sizeBytes: upload.sizeBytes,
    uploadedBy: upload.uploadedBy,
    createdAt: upload.createdAt,
  };
  if (upload.kind === 'audio') {
    return { ...base, durationMs: upload.durationMs ?? 0, transcript: null };
  }
  const size = await readImageSize(upload.blob);
  return { ...base, ...(size ?? {}), description: null };
}

/**
 * Envia ao Storage (mesmo caminho a cada tentativa) e cria o documento numa transação:
 * se o documento já existe (tentativa anterior chegou ao Firestore), não grava de novo,
 * então contadores e revisão da IA nunca duplicam.
 */
export function createFirebaseUploadPerformer(
  db: Firestore,
  storage: FirebaseStorage,
  now: () => string = () => new Date().toISOString(),
): UploadPerformer {
  const media = createFirebaseMedia(storage, db);
  return async (upload, onProgress, signal) => {
    try {
      const boxPath = ['moves', upload.moveId, 'boxes', upload.boxCode] as const;
      const boxRef = doc(db, ...boxPath);
      const itemRef = upload.itemId ? doc(db, ...boxPath, 'items', upload.itemId) : null;
      const [first = '', ...rest] =
        upload.kind === 'audio'
          ? audioCollectionPath(upload.moveId, upload.boxCode)
          : photoCollectionPath(upload.moveId, {
              boxCode: upload.boxCode,
              ...(upload.itemId ? { itemId: upload.itemId } : {}),
            });
      const mediaRef = doc(db, first, ...rest, upload.id);
      // A retry after a successful commit must not overwrite the immutable object.
      if (await runTransaction(db, async (tx) => (await tx.get(mediaRef)).exists())) return;
      signal.throwIfAborted();
      const generation = await uploadFile(storage, upload, onProgress, signal);
      const [data, download] = await Promise.all([
        mediaDocument(upload),
        media
          .uploaded(upload.storagePath, generation)
          .catch(() => ({ storageGeneration: generation })),
      ]);
      await media.seed(upload.storagePath, generation, upload.blob);
      await runTransaction(db, async (tx) => {
        const existing = await tx.get(mediaRef);
        if (existing.exists()) return;
        const box = await tx.get(boxRef);
        const item = itemRef ? await tx.get(itemRef) : null;
        if (
          !box.exists() ||
          box.data().deletedAt ||
          (item && (!item.exists() || item.data().deletedAt))
        )
          throw new UploadFailure('gone');
        const at = now();
        tx.set(mediaRef, { ...data, ...download, updatedAt: at, ...syncStamp() });
        const counter = upload.kind === 'audio' ? 'audioCount' : 'photoCount';
        // Quem enviou entra nos contribuidores da caixa (mesma transação do documento).
        const touched = {
          ...contributionFields(upload.uploadedBy, at),
          ...aiReviewPendingFields(),
          ...syncStamp(),
        };
        if (itemRef) {
          tx.update(itemRef, { photoCount: increment(1), updatedAt: at, ...syncStamp() });
          tx.update(boxRef, touched);
        } else {
          tx.update(boxRef, { [counter]: increment(1), ...touched });
        }
      });
    } catch (error) {
      throw classify(error);
    }
  };
}
