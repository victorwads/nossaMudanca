import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import { createBox, type Box, type BoxDimensions, type BoxItem } from '../models/box';
import { sortBoxes, type BoxRepository } from './boxRepository';

/** Projeção persistida no Firestore (privada a este serviço). */
interface BoxDocument {
  code: string;
  sequence: number;
  category?: string;
  dimensions?: BoxDimensions | null;
  items?: BoxItem[];
  createdAt: string;
  updatedAt: string;
}

interface CounterDocument {
  lastSequence: number;
}

const toBox = (data: BoxDocument): Box => ({
  code: data.code,
  sequence: data.sequence,
  category: data.category ?? '',
  dimensions: data.dimensions ?? null,
  items: data.items ?? [],
  createdAt: data.createdAt,
  updatedAt: data.updatedAt,
});

const toDocument = (box: Box): BoxDocument => ({ ...box });

/**
 * Caixas em `users/{uid}/boxes/{code}`. O código sequencial vem de um contador
 * em `users/{uid}/meta/boxCounter`, incrementado em transação.
 */
export function createFirestoreBoxRepository(
  db: Firestore,
  ownerUid: string,
  now: () => string = () => new Date().toISOString(),
): BoxRepository {
  const boxes = collection(db, 'users', ownerUid, 'boxes');
  const counter = doc(db, 'users', ownerUid, 'meta', 'boxCounter');

  return {
    list: async () => {
      const snapshot = await getDocs(boxes);
      return sortBoxes(snapshot.docs.map((item) => toBox(item.data() as BoxDocument)));
    },
    get: async (code) => {
      const snapshot = await getDoc(doc(boxes, code));
      return snapshot.exists() ? toBox(snapshot.data() as BoxDocument) : null;
    },
    create: (dimensions = null) =>
      runTransaction(db, async (transaction) => {
        const current = await transaction.get(counter);
        const lastSequence = current.exists()
          ? (current.data() as CounterDocument).lastSequence
          : 0;
        const box = createBox(lastSequence + 1, now(), dimensions);
        transaction.set(counter, { lastSequence: box.sequence } satisfies CounterDocument);
        transaction.set(doc(boxes, box.code), toDocument(box));
        return box;
      }),
    save: (box) => setDoc(doc(boxes, box.code), toDocument(box)),
    remove: (code) => deleteDoc(doc(boxes, code)),
  };
}
