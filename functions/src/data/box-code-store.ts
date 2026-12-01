import { syncStamp } from './sync-stamp.js';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import type { BoxCodeStore, DocData } from '@nossa-mudanca/app-tools';

/** BoxCodeStore (troca de código da caixa, app-tools/boxCodes) com o Admin SDK. */
export function adminBoxCodeStore(db: Firestore): BoxCodeStore {
  return {
    get: async (path) => {
      const snapshot = await db.doc(path).get();
      return snapshot.exists ? (snapshot.data() as DocData) : undefined;
    },
    list: async (path) => (await db.collection(path).get()).docs.map((doc) => ({ id: doc.id, data: doc.data() })),
    where: async (path, field, value) =>
      (await db.collection(path).where(field, '==', value).get()).docs.map((doc) => ({ id: doc.id, data: doc.data() })),
    commit: async (writes) => {
      const batch = db.batch();
      for (const write of writes) {
        if (write.kind === 'delete') batch.delete(db.doc(write.path));
        else if (write.kind === 'set') batch.set(db.doc(write.path), { ...write.data, ...syncStamp() });
        else batch.update(db.doc(write.path), { ...write.data, ...syncStamp() });
      }
      await batch.commit();
    },
    transaction: (run) =>
      db.runTransaction((transaction) =>
        run({
          get: async (path) => {
            const snapshot = await transaction.get(db.doc(path));
            return snapshot.exists ? (snapshot.data() as DocData) : undefined;
          },
          set: (path, data) => void transaction.set(db.doc(path), { ...data, ...syncStamp() }),
          update: (path, data) => void transaction.update(db.doc(path), { ...data, ...syncStamp() }),
        }),
      ),
    deleteField: () => FieldValue.delete(),
  };
}
