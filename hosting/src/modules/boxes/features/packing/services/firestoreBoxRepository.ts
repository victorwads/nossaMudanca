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

/** Campo do documento `moves/{moveId}` usado como contador de caixas. */
interface MoveCounter {
  lastBoxSequence?: number;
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
 * Caixas em `moves/{moveId}/boxes/{code}`. O código sequencial (CX-001 por mudança) vem do
 * campo `lastBoxSequence` do documento da mudança, incrementado em transação.
 */
export function createFirestoreBoxRepository(
  db: Firestore,
  moveId: string,
  now: () => string = () => new Date().toISOString(),
): BoxRepository {
  const move = doc(db, 'moves', moveId);
  const boxes = collection(move, 'boxes');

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
        const current = await transaction.get(move);
        const lastSequence = (current.data() as MoveCounter | undefined)?.lastBoxSequence ?? 0;
        const box = createBox(lastSequence + 1, now(), dimensions);
        transaction.update(move, { lastBoxSequence: box.sequence } satisfies MoveCounter);
        transaction.set(doc(boxes, box.code), toDocument(box));
        return box;
      }),
    save: (box) => setDoc(doc(boxes, box.code), toDocument(box)),
    remove: (code) => deleteDoc(doc(boxes, code)),
  };
}
