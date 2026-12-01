import { collection, type Firestore } from 'firebase/firestore';
import { watchLocalCollection, type LocalSnapshot } from '@/shared/config/firestoreLocalFirst';
import { mediaStatusOf, type BoxMediaStatus } from '../models/boxMediaStatus';
import {
  aiTextVersion,
  isLiveMediaDoc,
  type MediaResetEntry,
  type MediaTextField,
} from '../models/boxMediaReset';

export interface BoxMediaSnapshot {
  status: BoxMediaStatus;
  resetEntries: MediaResetEntry[];
}

/** Observe only the active box. These targets are shared by screens and the processing queues. */
export function watchBoxMediaStatus(
  db: Firestore,
  moveId: string,
  code: string,
  update: (status: BoxMediaStatus, inventory: BoxMediaSnapshot | null) => void,
) {
  const media = new Map<string, { stop: () => void; snapshot?: LocalSnapshot }>();
  let itemsReady = false;
  const prefix = `moves/${moveId}/boxes/${code}`;
  function publish() {
    const photos: Record<string, unknown>[] = [];
    const audios: Record<string, unknown>[] = [];
    const resetEntries: MediaResetEntry[] = [];
    if (!itemsReady) return;
    for (const [path, source] of media) {
      if (!source.snapshot) return;
      const audio = path.endsWith('/audios');
      const destination = audio ? audios : photos;
      const keys: readonly MediaTextField[] = audio
        ? ['transcript']
        : ['description', 'extractedText'];
      const ownerPath = path.slice(0, path.lastIndexOf('/'));
      for (const doc of source.snapshot.docs) {
        const data = doc.data();
        destination.push(data);
        if (!isLiveMediaDoc(data)) continue;
        const fields = keys
          .map((field) => aiTextVersion(data, field))
          .filter((field) => field !== null);
        if (fields.length) resetEntries.push({ path: doc.ref.path, ownerPath, fields });
      }
    }
    const status = mediaStatusOf(photos, audios);
    update(status, { status, resetEntries });
  }
  function add(path: string) {
    if (media.has(path)) return;
    const source: { stop: () => void; snapshot?: LocalSnapshot } = { stop: () => undefined };
    media.set(path, source);
    source.stop = watchLocalCollection(
      collection(db, path),
      path,
      (snapshot) => {
        if (snapshot.metadata.fromCache && !source.snapshot) return;
        source.snapshot = snapshot;
        publish();
      },
      () => {
        delete source.snapshot;
        update(null, null);
      },
    );
  }
  const photoPath = `${prefix}/photos`;
  const audioPath = `${prefix}/audios`;
  add(photoPath);
  add(audioPath);
  const itemPath = `${prefix}/items`;
  const stopItems = watchLocalCollection(
    collection(db, itemPath),
    itemPath,
    (snapshot) => {
      if (snapshot.metadata.fromCache && !itemsReady) return;
      const required = new Set([photoPath, audioPath]);
      for (const item of snapshot.docs) {
        const { deleted, deletedAt, photoCount } = item.data();
        if (deleted !== true && !deletedAt && photoCount !== 0)
          required.add(`${item.ref.path}/photos`);
      }
      for (const [path, source] of media) {
        if (required.has(path)) continue;
        source.stop();
        media.delete(path);
      }
      const added = [...required].filter((path) => !media.has(path));
      if (added.length) update(null, null);
      for (const path of added) add(path);
      itemsReady = true;
      publish();
    },
    () => {
      itemsReady = false;
      update(null, null);
    },
  );
  return () => {
    stopItems();
    for (const source of media.values()) source.stop();
  };
}
