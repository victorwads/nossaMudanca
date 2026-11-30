import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  type Firestore,
} from 'firebase/firestore';
import {
  modelSlug,
  personalModelEntry,
  userModelsPath,
  type PersonalModel,
} from '@nossa-mudanca/planner-core';

export function createPersonalModelsStore(db: Firestore) {
  const collectionFor = (uid: string) => collection(db, userModelsPath(uid));
  return {
    async list(uid: string) {
      const snapshot = await getDocs(collectionFor(uid));
      return {
        models: snapshot.docs.map((entry) =>
          personalModelEntry(uid, entry.id, entry.data() as PersonalModel),
        ),
        fromCache: snapshot.metadata.fromCache,
      };
    },
    async read(uid: string, key: string) {
      const entry = await getDoc(doc(collectionFor(uid), key));
      return entry.exists()
        ? personalModelEntry(uid, entry.id, entry.data() as PersonalModel)
        : null;
    },
    async create(uid: string, model: PersonalModel) {
      const slug = modelSlug(model.name);
      if (!slug) throw new Error('Invalid model name');
      const ref = doc(collectionFor(uid), slug);
      const result = await runTransaction(db, async (tx) => {
        if ((await tx.get(ref)).exists()) return false;
        tx.set(ref, model);
        return true;
      });
      return result ? personalModelEntry(uid, ref.id, model) : null;
    },
    async replace(uid: string, key: string, model: PersonalModel) {
      const ref = doc(collectionFor(uid), key);
      const written = await runTransaction(db, async (transaction) => {
        if (!(await transaction.get(ref)).exists()) return false;
        transaction.set(ref, model);
        return true;
      });
      return written ? personalModelEntry(uid, ref.id, model) : null;
    },
  };
}
