import { initializeApp, deleteApp } from 'firebase/app';
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getFirestore,
  setDoc,
  terminate,
  updateDoc,
} from 'firebase/firestore';
import { describe, expect, it } from 'vitest';
import {
  readLocalCollection,
  readLocalDocument,
  watchLocalCollection,
  syncStamp,
} from './firestoreLocalFirst';

const endpoint = process.env.FIRESTORE_EMULATOR_HOST;
describe.skipIf(!endpoint)('shared Firestore replica (emulator)', () => {
  it('bootstraps legacy documents once and delivers edits and tombstones to shared readers', async () => {
    const uid = crypto.randomUUID();
    const [host, port] = endpoint?.split(':') ?? [];
    const appA = initializeApp({ projectId: 'nossamudanca' }, `${uid}-a`);
    const appB = initializeApp({ projectId: 'nossamudanca' }, `${uid}-b`);
    const dbA = getFirestore(appA);
    const dbB = getFirestore(appB);
    if (!host || !port) throw new Error('Missing emulator host');
    for (const db of [dbA, dbB]) {
      connectFirestoreEmulator(db, host, Number(port), { mockUserToken: { user_id: uid } });
    }
    const move = doc(dbA, 'moves', uid);
    const ref = collection(dbA, 'moves', uid, 'boxes');
    const box = doc(ref, 'CX-001');
    const remote = doc(dbB, box.path);
    try {
      await setDoc(move, { name: 'Sync', members: [uid], createdBy: uid, ...syncStamp() });
      await setDoc(remote, { name: 'Legado', code: 'CX-001', ...syncStamp() });
      const [first, lookup] = await Promise.all([readLocalCollection(ref), readLocalDocument(box)]);
      expect(first.docs.map((row) => String(row.data().name))).toEqual(['Legado']);
      expect(lookup?.data()?.code).toBe('CX-001');
      const events: string[] = [];
      const stop = watchLocalCollection(
        ref,
        ref.path,
        (snapshot) => {
          for (const change of snapshot.docChanges()) {
            const { name, deleted } = change.doc.data();
            if (change.type === 'modified') events.push(deleted ? 'deleted' : String(name));
          }
        },
        (error) => {
          throw error;
        },
      );
      try {
        await updateDoc(remote, {
          name: 'Novo',
          updatedAt: '2026-12-01T01:00:00.000Z',
          ...syncStamp(),
        });
        await expect.poll(() => events).toContain('Novo');
        await updateDoc(remote, {
          deleted: true,
          deletedAt: '2026-12-01T01:01:00.000Z',
          updatedAt: '2026-12-01T01:01:00.000Z',
          ...syncStamp(),
        });
        await expect.poll(() => events).toContain('deleted');
        expect((await readLocalDocument(box))?.data()?.['deleted']).toBe(true);
      } finally {
        stop();
      }
    } finally {
      await Promise.all([terminate(dbA), terminate(dbB)]);
      await Promise.all([deleteApp(appA), deleteApp(appB)]);
    }
  });
});
