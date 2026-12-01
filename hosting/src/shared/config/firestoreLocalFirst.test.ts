import { initializeApp, deleteApp } from 'firebase/app';
import { collection, disableNetwork, getFirestore, terminate } from 'firebase/firestore';
import { expect, it } from 'vitest';
import { readLocalCollection } from './firestoreLocalFirst';

it('fails cold bootstrap instead of hanging or treating it as empty inventory', async () => {
  const app = initializeApp({ projectId: 'offline-demo' }, 'offline-bootstrap');
  const db = getFirestore(app);
  try {
    await disableNetwork(db);
    await expect(readLocalCollection(collection(db, 'inventory'))).rejects.toThrow(
      'Firestore sync unavailable',
    );
  } finally {
    await terminate(db);
    await deleteApp(app);
  }
}, 8000);
