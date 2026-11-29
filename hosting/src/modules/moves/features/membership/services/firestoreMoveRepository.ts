import {
  addDoc,
  arrayUnion,
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Firestore,
  type Timestamp,
} from 'firebase/firestore';
import type { MoveRepository } from './moveRepository';

/** Documento `moves/{moveId}` (privado a este serviço). */
interface MoveDocument {
  name?: string;
  members?: string[];
  createdBy?: string;
  createdAt?: Timestamp | null;
}

export function createFirestoreMoveRepository(db: Firestore, uid: string): MoveRepository {
  const moves = collection(db, 'moves');
  return {
    listMine: async () => {
      const snapshot = await getDocs(query(moves, where('members', 'array-contains', uid)));
      return snapshot.docs.map((item) => {
        const data = item.data() as MoveDocument;
        return {
          id: item.id,
          name: data.name ?? '',
          members: data.members ?? [],
          createdBy: data.createdBy ?? '',
          createdAt: data.createdAt?.toDate().toISOString() ?? '',
        };
      });
    },
    create: async (name) => {
      const ref = await addDoc(moves, {
        name,
        members: [uid],
        createdBy: uid,
        createdAt: serverTimestamp(),
      });
      return {
        id: ref.id,
        name,
        members: [uid],
        createdBy: uid,
        createdAt: new Date().toISOString(),
      };
    },
    addMember: async (moveId, member) => {
      await updateDoc(doc(moves, moveId), { members: arrayUnion(member) });
    },
  };
}
