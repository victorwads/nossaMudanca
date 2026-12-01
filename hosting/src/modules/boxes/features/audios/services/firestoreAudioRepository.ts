import { readMediaSource } from '@nossa-mudanca/app-tools';
import {
  collection,
  doc,
  getDocs,
  increment,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { getDownloadURL, ref, type FirebaseStorage } from 'firebase/storage';
import { audioCollectionPath, type BoxAudio } from '../models/audio';
import { aiReviewPendingFields } from '../../packing/services/aiReviewFields';
import { contributionFields } from '../../packing/services/contributionFields';
import type { AudioRepository } from './audioRepository';

/** Documento de áudio (ver docs/data-model.md, "Áudios da caixa"). */
interface AudioDocument {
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
  const audios = (boxCode: string) => {
    const [first = '', ...rest] = audioCollectionPath(moveId, boxCode);
    return collection(db, first, ...rest);
  };
  const box = (boxCode: string) => doc(db, 'moves', moveId, 'boxes', boxCode);

  const toAudio = (id: string, data: AudioDocument, url: string | null): BoxAudio => ({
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
    url,
  });

  return {
    list: async (boxCode) => {
      const snapshot = await getDocs(audios(boxCode));
      const list = await Promise.all(
        snapshot.docs
          .map((item) => ({ id: item.id, data: item.data() as AudioDocument }))
          .filter(({ data }) => !data.deletedAt)
          .map(async ({ id, data }) => {
            const url = await getDownloadURL(ref(storage, data.storagePath)).catch(() => null);
            return toAudio(id, data, url);
          }),
      );
      return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    remove: async (boxCode, audio) => {
      const batch = writeBatch(db);
      batch.update(doc(audios(boxCode), audio.id), { deletedAt: now(), deletedBy: userId });
      batch.update(box(boxCode), {
        audioCount: increment(-1),
        ...contributionFields(userId, now()),
        ...aiReviewPendingFields(),
      });
      await batch.commit();
    },
  };
}
