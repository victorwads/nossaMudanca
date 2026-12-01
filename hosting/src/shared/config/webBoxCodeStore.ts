import { syncStamp } from './firestoreLocalFirst';
import {
  deleteField,
  doc,
  collection,
  getDoc,
  getDocs,
  query,
  runTransaction,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import type { BoxCodeStore } from '@nossa-mudanca/app-tools';

/**
 * BoxCodeStore (troca de código da caixa, @nossa-mudanca/app-tools/boxCodes) com o Firestore
 * Web: usado pelo app (aba Detalhes) e pelo WebMCP (boxes_change_box_code), agindo como o usuário.
 */
export function createWebBoxCodeStore(db: Firestore): BoxCodeStore {
  return {
    get: async (path) => {
      const snapshot = await getDoc(doc(db, path));
      return snapshot.exists() ? snapshot.data() : undefined;
    },
    list: async (path) =>
      (await getDocs(collection(db, path))).docs.map((item) => ({
        id: item.id,
        data: item.data(),
      })),
    where: async (path, field, value) =>
      (await getDocs(query(collection(db, path), where(field, '==', value)))).docs.map((item) => ({
        id: item.id,
        data: item.data(),
      })),
    commit: async (writes) => {
      const batch = writeBatch(db);
      for (const write of writes) {
        if (write.kind === 'delete') batch.delete(doc(db, write.path));
        else if (write.kind === 'set')
          batch.set(doc(db, write.path), { ...write.data, ...syncStamp() });
        else batch.update(doc(db, write.path), { ...write.data, ...syncStamp() });
      }
      await batch.commit();
    },
    transaction: (run) =>
      runTransaction(db, (transaction) =>
        run({
          get: async (path) => {
            const snapshot = await transaction.get(doc(db, path));
            return snapshot.exists() ? snapshot.data() : undefined;
          },
          set: (path, data) => void transaction.set(doc(db, path), { ...data, ...syncStamp() }),
          update: (path, data) =>
            void transaction.update(doc(db, path), { ...data, ...syncStamp() }),
        }),
      ),
    deleteField: () => deleteField(),
  };
}
