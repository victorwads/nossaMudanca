import { readLocalCollection, syncStamp } from '@/shared/config/firestoreLocalFirst';
import {
  addDoc,
  arrayUnion,
  collection,
  doc,
  FieldPath,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Firestore,
  type Timestamp,
} from 'firebase/firestore';
import {
  emptyLocation,
  initialMembers,
  type MemberProfile,
  type MoveLocation,
} from '../models/move';
import type { MoveRepository } from './moveRepository';

/** Documento `moves/{moveId}` (privado a este serviço). */
interface MoveDocument {
  name?: string;
  origin?: MoveLocation;
  destination?: MoveLocation;
  members?: string[];
  memberProfiles?: Record<string, MemberProfile>;
  createdBy?: string;
  createdAt?: Timestamp | null;
}

/** Firestore não aceita `undefined`: grava a foto só quando existe. */
const toProfileDocument = (profile: MemberProfile): MemberProfile =>
  profile.photoURL ? { name: profile.name, photoURL: profile.photoURL } : { name: profile.name };

export function createFirestoreMoveRepository(db: Firestore, uid: string): MoveRepository {
  const moves = collection(db, 'moves');
  return {
    listMine: async () => {
      const snapshot = await readLocalCollection(
        query(moves, where('members', 'array-contains', uid)),
        moves.path,
        { owner: uid },
      );
      return snapshot.docs.map((item) => {
        const data = item.data() as MoveDocument;
        return {
          id: item.id,
          name: data.name ?? '',
          origin: data.origin ?? emptyLocation(),
          destination: data.destination ?? emptyLocation(),
          members: data.members ?? [],
          memberProfiles: data.memberProfiles ?? {},
          createdBy: data.createdBy ?? '',
          createdAt: data.createdAt?.toDate().toISOString() ?? '',
        };
      });
    },
    create: async (draft, creator) => {
      const { members, memberProfiles } = initialMembers(
        uid,
        toProfileDocument(creator),
        draft.members,
      );
      const { name, origin, destination } = draft;
      const ref = await addDoc(moves, {
        name,
        origin,
        destination,
        members,
        memberProfiles,
        createdBy: uid,
        createdAt: serverTimestamp(),
        ...syncStamp(),
        updatedAt: new Date().toISOString(),
      });
      return {
        id: ref.id,
        name,
        origin,
        destination,
        members,
        memberProfiles,
        createdBy: uid,
        createdAt: new Date().toISOString(),
      };
    },
    addMember: async (moveId, member, name) => {
      const ref = doc(moves, moveId);
      if (name) {
        await updateDoc(
          ref,
          'members',
          arrayUnion(member),
          new FieldPath('memberProfiles', member),
          { name },
          'updatedAt',
          new Date().toISOString(),
          'syncedAt',
          serverTimestamp(),
        );
      } else {
        await updateDoc(ref, {
          members: arrayUnion(member),
          updatedAt: new Date().toISOString(),
          ...syncStamp(),
        });
      }
    },
    updateDetails: async (moveId, details) => {
      await updateDoc(doc(moves, moveId), {
        ...syncStamp(),
        name: details.name,
        origin: details.origin,
        destination: details.destination,
        updatedAt: new Date().toISOString(),
      });
    },
    saveProfile: async (moveId, member, profile) => {
      await updateDoc(
        doc(moves, moveId),
        new FieldPath('memberProfiles', member),
        toProfileDocument(profile),
        'updatedAt',
        new Date().toISOString(),
        'syncedAt',
        serverTimestamp(),
      );
    },
  };
}
