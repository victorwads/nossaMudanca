import { readLocalCollection, syncStamp } from '@/shared/config/firestoreLocalFirst';
import { readMediaSource } from '@nossa-mudanca/app-tools';
import { collection, doc, increment, writeBatch, type Firestore } from 'firebase/firestore';
import type { FirebaseStorage } from 'firebase/storage';
import {
  createFirebaseMedia,
  mediaDownloadFields,
  type MediaDownloadFields,
} from '@/shared/media/firebaseMedia';
import { audioCollectionPath, type BoxAudio } from '../models/audio';
import { aiReviewPendingFields } from '../../packing/services/aiReviewFields';
import { clearMediaTextFields } from '../../packing/services/mediaTextFields';
import { contributionFields } from '../../packing/services/contributionFields';
import type { AudioRepository } from './audioRepository';

/** Documento de áudio (ver docs/data-model.md, "Áudios da caixa"). */
interface AudioDocument extends MediaDownloadFields {
  storagePath: string;
  contentType: string;
  durationMs: number;
  sizeBytes: number;
  transcript?: string | null;
  transcribedBy?: 'user' | 'ai';
  transcribedAt?: string;
  transcribedSource?: unknown;
  uploadedBy: string;
  createdAt: string;
  deletedAt?: string;
  deletedBy?: string;
}

export function createFirestoreAudioRepository(
  db: Firestore,
  storage: FirebaseStorage,
  moveId: string,
  userId: string,
  now: () => string = () => new Date().toISOString(),
): AudioRepository {
  const media = createFirebaseMedia(storage, db);
  const audios = (boxCode: string) => {
    const [first = '', ...rest] = audioCollectionPath(moveId, boxCode);
    return collection(db, first, ...rest);
  };
  const box = (boxCode: string) => doc(db, 'moves', moveId, 'boxes', boxCode);

  const toAudio = (id: string, data: AudioDocument, loadBlob: () => Promise<Blob>): BoxAudio => ({
    id,
    storagePath: data.storagePath,
    contentType: data.contentType,
    durationMs: data.durationMs,
    sizeBytes: data.sizeBytes,
    transcript: data.transcript ?? null,
    transcribedBy: data.transcribedBy ?? null,
    transcribedSource: readMediaSource(data.transcribedSource) ?? null,
    uploadedBy: data.uploadedBy,
    createdAt: data.createdAt,
    loadBlob,
  });

  return {
    list: async (boxCode) => {
      const snapshot = await readLocalCollection(audios(boxCode));
      const list = snapshot.docs.flatMap((item) => {
        const data = item.data() as AudioDocument;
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
        return [toAudio(item.id, data, () => media.blob(userId, asset))];
      });
      return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    clearTranscript: async (boxCode, id) => {
      const at = now();
      const batch = writeBatch(db);
      batch.update(doc(audios(boxCode), id), clearMediaTextFields('transcript', at));
      batch.update(box(boxCode), {
        ...contributionFields(userId, at),
        ...aiReviewPendingFields(),
        ...syncStamp(),
      });
      await batch.commit();
    },
    remove: async (boxCode, audio) => {
      const at = now();
      const batch = writeBatch(db);
      batch.update(doc(audios(boxCode), audio.id), {
        deleted: true,
        deletedAt: at,
        updatedAt: at,
        deletedBy: userId,
        ...syncStamp(),
      });
      batch.update(box(boxCode), {
        audioCount: increment(-1),
        ...contributionFields(userId, at),
        ...aiReviewPendingFields(),
        ...syncStamp(),
      });
      await batch.commit();
      await media.forget(audio.storagePath);
    },
  };
}
