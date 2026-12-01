import { readLocalCollection, syncStamp } from '@/shared/config/firestoreLocalFirst';
import { contentChanged, type MediaSource } from '@nossa-mudanca/app-tools';
import { mediaDownloadFields, type MediaDownloadFields } from '@/shared/media/firebaseMedia';
import { NANO_MODEL } from '../../nano/services/nanoModel';
import { collection, doc, runTransaction, type Firestore } from 'firebase/firestore';

interface AudioCandidate extends MediaDownloadFields {
  path: string;
  boxPath: string;
  storagePath: string;
  contentType: string;
  reprocessId?: string;
}
export interface AudioTranscription {
  transcript: string;
  /** Every model that produced a part of the transcript, in order of first use. */
  models: readonly [string, ...string[]];
}
interface AudioFields extends MediaDownloadFields {
  deletedAt?: string;
  transcribedBy?: 'user' | 'ai';
  transcript?: string | null;
  storagePath?: string;
  contentType?: string;
  reprocessId?: string;
}

const hasTranscript = (audio: AudioFields) =>
  audio.transcript != null && (audio.transcript !== '' || audio.transcribedBy === 'ai');

export function audioTranscriptionPatch(
  audio: AudioFields,
  result: AudioTranscription,
  now: string,
) {
  if (audio.deletedAt || hasTranscript(audio)) return null;
  const [model, ...others] = result.models;
  const source: MediaSource = others.length
    ? { via: 'mixed', models: [...result.models], at: now }
    : { via: model === NANO_MODEL ? 'device' : 'cloud', model, at: now };
  return {
    transcript: result.transcript,
    transcribedBy: 'ai',
    transcribedAt: now,
    transcribedSource: source,
    model: result.models.at(-1) ?? model,
  };
}

export function createLocalAudioRepository(db: Firestore, moveId: string) {
  return {
    async list(signal: AbortSignal) {
      signal.throwIfAborted();
      let complete = true;
      const pending: AudioCandidate[] = [];
      const ref = collection(db, 'moves', moveId, 'boxes');
      const boxes = await readLocalCollection(ref, ref.path, { signal });
      complete &&= !boxes.metadata.fromCache && !boxes.metadata.hasPendingWrites;
      for (const box of boxes.docs) {
        signal.throwIfAborted();
        if (box.data().deletedAt || box.data().audioCount === 0) continue;
        const ref = collection(box.ref, 'audios');
        const audios = await readLocalCollection(ref, ref.path, { signal });
        complete &&= !audios.metadata.fromCache && !audios.metadata.hasPendingWrites;
        for (const audio of audios.docs) {
          const fields = audio.data() as AudioFields;
          const { deletedAt, storagePath, contentType } = fields;
          if (!deletedAt && !hasTranscript(fields) && storagePath && contentType) {
            pending.push({
              path: audio.ref.path,
              ...(fields.reprocessId ? { reprocessId: fields.reprocessId } : {}),
              boxPath: box.ref.path,
              storagePath,
              contentType,
              ...mediaDownloadFields(audio.data()),
            });
          }
        }
      }
      return { items: pending, complete };
    },
    async save(candidate: AudioCandidate, result: AudioTranscription, signal: AbortSignal) {
      const audio = doc(db, candidate.path);
      const box = doc(db, candidate.boxPath);
      await runTransaction(db, async (tx) => {
        signal.throwIfAborted();
        const [saved, parent] = await Promise.all([tx.get(audio), tx.get(box)]);
        signal.throwIfAborted();
        if (!parent.exists() || parent.data().deletedAt) return;
        const data = saved.data() as AudioFields | undefined;
        if (
          data?.storagePath !== candidate.storagePath ||
          data.reprocessId !== candidate.reprocessId ||
          (candidate.storageGeneration && data.storageGeneration !== candidate.storageGeneration)
        )
          return;
        const now = new Date().toISOString();
        const patch = audioTranscriptionPatch(data, result, now);
        if (!patch) return;
        tx.update(audio, { ...patch, updatedAt: now, ...syncStamp() });
        tx.update(box, { ...contentChanged(now), ...syncStamp() });
      });
    },
  };
}
