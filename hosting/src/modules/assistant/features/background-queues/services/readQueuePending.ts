import { readLocalCollection } from '@/shared/config/firestoreLocalFirst';
import { collection, type Firestore } from 'firebase/firestore';
import { createLocalAudioRepository } from '../../audio-queue/services/localAudioRepository';
import { readPendingReviews } from '../../item-review/services/readPendingReviews';
import { createLocalPhotoRepository } from '../../photo-queue/services/localPhotoRepository';
import {
  boxEntries,
  mediaEntries,
  type PendingEntry,
  type QueueSection,
} from '../models/queuePending';

/** Box names come from the local replica; nothing here asks the server. */
async function readBoxNames(db: Firestore, moveId: string, signal: AbortSignal) {
  const ref = collection(db, 'moves', moveId, 'boxes');
  const boxes = await readLocalCollection(ref, ref.path, { signal });
  const names = new Map<string, string>();
  for (const row of boxes.docs) {
    const data = row.data();
    if (!data.deletedAt && typeof data.name === 'string') names.set(row.id, data.name);
  }
  return names;
}

/** What each queue would still process, read from the same local views the queues use. */
export async function readQueuePending(
  section: QueueSection,
  db: Firestore,
  moveId: string,
  signal: AbortSignal,
  indexedBoxes: readonly string[],
): Promise<PendingEntry[]> {
  const names = await readBoxNames(db, moveId, signal);
  signal.throwIfAborted();
  if (section === 'search') {
    return boxEntries(
      indexedBoxes.map((code) => ({ code })),
      names,
    );
  }
  if (section === 'reviews') {
    const { boxes } = await readPendingReviews(db, moveId, signal);
    return boxEntries(boxes, names);
  }
  const repository =
    section === 'images'
      ? createLocalPhotoRepository(db, moveId)
      : createLocalAudioRepository(db, moveId);
  const { items } = await repository.list(signal);
  return mediaEntries(items, names);
}
