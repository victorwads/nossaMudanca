import { parseAudioPath, parsePhotoPath } from '@nossa-mudanca/app-tools';
import type { Firestore } from 'firebase/firestore';
import { ref, type FirebaseStorage } from 'firebase/storage';
import { observeLocalFirestoreChanges } from '@/shared/config/firestoreLocalFirst';
import { pruneCachedMedia, removeLegacyMedia, withMediaLock } from './mediaCache';

const observed = new WeakSet<Firestore>();

/** Subscribe to the existing replica's events without opening any extra Firebase listeners. */
export function observeMediaCache(db: Firestore, storage: FirebaseStorage) {
  if (observed.has(db)) return;
  observed.add(db);
  const bucket = ref(storage).bucket;
  observeLocalFirestoreChanges((changes) => {
    for (const { doc, type } of changes) {
      if (
        doc.ref.firestore !== db ||
        doc.metadata.fromCache ||
        doc.metadata.hasPendingWrites ||
        type === 'removed'
      )
        continue;
      const location = parsePhotoPath(doc.ref.path) ?? parseAudioPath(doc.ref.path);
      if (!location) continue;
      const { storagePath, storageGeneration, deletedAt, deleted } = doc.data();
      if (typeof storagePath !== 'string' || !storagePath.startsWith(`moves/${location.moveId}/`))
        continue;
      const removed = Boolean(deletedAt || deleted === true);
      const keep =
        typeof storageGeneration === 'string' && /^\d+$/.test(storageGeneration)
          ? storageGeneration
          : undefined;
      if (!removed && !keep) continue;
      void withMediaLock(bucket, storagePath, async () => {
        await pruneCachedMedia(bucket, storagePath, removed ? undefined : keep);
        if (removed) await removeLegacyMedia(bucket, storagePath);
      }).catch(() => undefined);
    }
  });
}
