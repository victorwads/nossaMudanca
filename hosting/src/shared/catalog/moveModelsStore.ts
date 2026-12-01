import { readLocalCollection, syncStamp } from '@/shared/config/firestoreLocalFirst';
import { collection, doc, runTransaction, type Firestore } from 'firebase/firestore';
import {
  BOX_MODEL_ID,
  modelSlug,
  moveModelsPath,
  registeredModel,
  type MoveModel,
} from '@nossa-mudanca/planner-core';

export function createMoveModelsStore(db: Firestore) {
  const collectionFor = (moveId: string) => collection(db, moveModelsPath(moveId));
  return {
    async list(moveId: string, fromServer = false) {
      const ref = collectionFor(moveId);
      const snapshot = await readLocalCollection(ref, ref.path, { requireCurrent: fromServer });
      return {
        models: snapshot.docs
          .filter((entry) => entry.id !== BOX_MODEL_ID)
          .map((entry) => registeredModel(entry.id, entry.data() as MoveModel)),
        fromCache: snapshot.metadata.fromCache,
      };
    },
    async create(moveId: string, model: MoveModel) {
      const slug = modelSlug(model.name);
      if (!slug || slug === BOX_MODEL_ID) return null;
      const ref = doc(collectionFor(moveId), slug);
      const written = await runTransaction(db, async (tx) => {
        if ((await tx.get(ref)).exists()) return false;
        tx.set(ref, { ...model, updatedAt: new Date().toISOString(), ...syncStamp() });
        return true;
      });
      return written ? registeredModel(slug, model) : null;
    },
    async import(moveId: string, key: string, model: MoveModel, expected: 'absent' | 'existing') {
      if (key === BOX_MODEL_ID) throw new Error('Reserved model ID');
      const ref = doc(collectionFor(moveId), key);
      await runTransaction(db, async (tx) => {
        if ((await tx.get(ref)).exists() !== (expected === 'existing'))
          throw new Error('Model changed since preview');
        tx.set(ref, { ...model, updatedAt: new Date().toISOString(), ...syncStamp() });
      });
    },
    async replace(moveId: string, key: string, model: MoveModel) {
      if (key === BOX_MODEL_ID) return null;
      const ref = doc(collectionFor(moveId), key);
      const written = await runTransaction(db, async (tx) => {
        if (!(await tx.get(ref)).exists()) return false;
        tx.set(ref, { ...model, updatedAt: new Date().toISOString(), ...syncStamp() });
        return true;
      });
      return written ? registeredModel(key, model) : null;
    },
  };
}
