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
  page?: { limit: number; boxCode?: string | undefined },
  /** Only boxes this user contributed to (automatic review default, avoids two members reviewing the same box). */
  onlyContributor?: string,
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
  const rows = page
    ? [...boxes.docs].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    : boxes.docs;
  for (const row of rows) {
    if (page?.boxCode && row.id !== page.boxCode) continue;
    signal?.throwIfAborted();
    const raw = row.data();
    const box = toBox(raw);
    if (box.aiReview?.status === 'validated') continue;
    if (onlyContributor && !box.contributors.includes(onlyContributor)) continue;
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
    ready.push(
      ...buildBoxesForReview([
        {
          box,
          closed: Boolean(raw.closed),
          items: children.map(({ item, photos }) => ({
            item,
            photos: (photos?.docs ?? []).map((photo) =>
              toPhoto(photo.ref.path, photo.id, photo.data()),
            ),
          })),
          photos: (photos?.docs ?? []).map((photo) =>
            toPhoto(photo.ref.path, photo.id, photo.data()),
          ),
          audios: (audios?.docs ?? []).map((audio) =>
            toAudio(audio.ref.path, audio.id, audio.data()),
          ),
        },
      ]),
    );
    if (page && ready.length > page.limit) break;
  }
  return {
    boxes: page
      ? ready
      : ready.sort((a, b) =>
          bySequence(
            { sequence: Number(a.code.split('-')[1]) },
            { sequence: Number(b.code.split('-')[1]) },
          ),
        ),
    complete,
  };
}
