import { getFirebase } from '@/shared/config/firebase';
import { createFirebaseUploadPerformer } from './firebaseUploadPerformer';
import { UploadQueue } from './uploadQueue';
import { createIndexedDbUploadStore, createMemoryUploadStore } from './uploadStore';

/** Fila do app (IndexedDB + Firebase); `null` no modo local (sem Storage). */
export function createAppUploadQueue(): UploadQueue | null {
  const firebase = getFirebase();
  if (!firebase) return null;
  const store =
    typeof indexedDB === 'undefined' ? createMemoryUploadStore() : createIndexedDbUploadStore();
  return new UploadQueue({
    store,
    perform: createFirebaseUploadPerformer(firebase.db, firebase.storage),
  });
}
