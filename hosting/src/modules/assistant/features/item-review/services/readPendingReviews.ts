import { readLocalCollection } from '@/shared/config/firestoreLocalFirst';
import {
  buildBoxesForReview,
  bySequence,
  isDeleted,
  toAudio,
  toBox,
  toItem,
  toPhoto,
} from '@nossa-mudanca/app-tools';
import { collection, type CollectionReference, type Firestore } from 'firebase/firestore';

/** Discovery uses the same collection targets as packing, media and embeddings. */
export async function readPendingReviews(
  db: Firestore,
  moveId: string,
  signal?: AbortSignal,
  versions?: Map<string, unknown>,
) {
  let complete = true;
  async function read(ref: CollectionReference) {
    const snapshot = await readLocalCollection(ref, ref.path, { signal });
    signal?.throwIfAborted();
    const current = !snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites;
    complete &&= current;
    return { docs: snapshot.docs.filter((row) => !isDeleted(row.data())), current };
  }
  const boxes = await read(collection(db, 'moves', moveId, 'boxes'));
  if (!boxes.current) return { boxes: [], complete: false };
  const ready = [];
  for (const row of boxes.docs) {
    signal?.throwIfAborted();
    const raw = row.data();
    const box = toBox(raw);
    if (box.aiReview?.status === 'validated') continue;
    const [items, photos, audios] = await Promise.all([
      raw.itemCount === 0 ? null : read(collection(row.ref, 'items')),
      raw.photoCount === 0 ? null : read(collection(row.ref, 'photos')),
      raw.audioCount === 0 ? null : read(collection(row.ref, 'audios')),
    ]);
    if ([items, photos, audios].some((snapshot) => snapshot && !snapshot.current)) continue;
    const children = await Promise.all(
      (items?.docs ?? []).map(async (item) => ({
        item: toItem(item.id, item.data()),
        photos: item.data().photoCount === 0 ? null : await read(collection(item.ref, 'photos')),
      })),
    );
    if (children.some(({ photos }) => photos && !photos.current)) continue;
    versions?.set(box.code, raw.updatedAt);
    ready.push({
      box,
      closed: Boolean(raw.closed),
      items: children.map(({ item, photos }) => ({
        item,
        photos: (photos?.docs ?? []).map((photo) =>
          toPhoto(photo.ref.path, photo.id, photo.data()),
        ),
      })),
      photos: (photos?.docs ?? []).map((photo) => toPhoto(photo.ref.path, photo.id, photo.data())),
      audios: (audios?.docs ?? []).map((audio) => toAudio(audio.ref.path, audio.id, audio.data())),
    });
  }
  return { boxes: buildBoxesForReview(ready.sort((a, b) => bySequence(a.box, b.box))), complete };
}
