import {
  collection,
  doc,
  getDocs,
  increment,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes, type FirebaseStorage } from 'firebase/storage';
import {
  MAX_AUDIO_BYTES,
  audioCollectionPath,
  audioStoragePath,
  baseContentType,
  type BoxAudio,
} from '../models/audio';
import { aiReviewPendingFields } from '../../packing/services/aiReviewFields';
import { AudioUploadFailure, type AudioRepository } from './audioRepository';

/** Cada upload tem caminho novo: o arquivo nunca muda e pode ficar em cache para sempre. */
const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

/** Documento de áudio (ver docs/data-model.md, "Áudios da caixa"). */
interface AudioDocument {
  storagePath: string;
  contentType: string;
  durationMs: number;
  sizeBytes: number;
  transcript?: string | null;
  transcribedBy?: 'user' | 'ai';
  transcribedAt?: string;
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
    add: async (boxCode, recording) => {
      if (recording.blob.size > MAX_AUDIO_BYTES) throw new AudioUploadFailure('tooLarge');
      const contentType = baseContentType(recording.contentType || recording.blob.type);
      const audioRef = doc(audios(boxCode));
      const storagePath = audioStoragePath(moveId, boxCode, audioRef.id, contentType);
      const fileRef = ref(storage, storagePath);
      try {
        await uploadBytes(fileRef, recording.blob, {
          contentType,
          cacheControl: IMMUTABLE_CACHE_CONTROL,
        });
        const data: AudioDocument = {
          storagePath,
          contentType,
          durationMs: Math.round(recording.durationMs),
          sizeBytes: recording.blob.size,
          transcript: null,
          uploadedBy: userId,
          createdAt: now(),
        };
        const batch = writeBatch(db);
        batch.set(audioRef, data);
        batch.update(box(boxCode), { audioCount: increment(1), ...aiReviewPendingFields() });
        await batch.commit();
        const url = await getDownloadURL(fileRef).catch(() => null);
        return toAudio(audioRef.id, data, url);
      } catch {
        throw new AudioUploadFailure('failed');
      }
    },
    remove: async (boxCode, audio) => {
      const batch = writeBatch(db);
      batch.update(doc(audios(boxCode), audio.id), { deletedAt: now(), deletedBy: userId });
      batch.update(box(boxCode), { audioCount: increment(-1), ...aiReviewPendingFields() });
      await batch.commit();
    },
  };
}
