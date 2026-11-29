import { deleteDoc, doc, getDoc, setDoc, type Firestore } from 'firebase/firestore';
import { toJsonPlan, type ApartmentPlan } from '../models/plan';
import { checkStoredPlan, type PlanRepository } from './planRepository';

type Room = ApartmentPlan['rooms'][number];
type Point = NonNullable<Room['outline']>[number];

/**
 * Documento `moves/{moveId}/plans/apartment`: ApartmentPlan, exceto que o Firestore não aceita
 * arrays aninhados, então `wallFootprints` (Point[][]) é gravado como `{ points }[]`.
 */
type StoredRoom = Omit<Room, 'wallFootprints'> & { wallFootprints?: { points: Point[] }[] };
type PlanDocument = Omit<ApartmentPlan, 'rooms'> & { rooms: StoredRoom[] };

function encode(plan: ApartmentPlan): PlanDocument {
  const json = toJsonPlan(plan);
  return {
    ...json,
    rooms: json.rooms.map(({ wallFootprints, ...room }) =>
      wallFootprints
        ? { ...room, wallFootprints: wallFootprints.map((points) => ({ points })) }
        : room,
    ),
  };
}

/** Móvel removido logicamente (MCP): fica no documento com deletedAt e não aparece no app. */
interface StoredFurniture {
  deletedAt?: string;
}
const isRemoved = (furniture: unknown) => !!(furniture as StoredFurniture | null)?.deletedAt;

function decode(data: Partial<PlanDocument>): unknown {
  if (!Array.isArray(data.rooms)) return data;
  return {
    ...data,
    ...(Array.isArray(data.furniture)
      ? { furniture: data.furniture.filter((furniture) => !isRemoved(furniture)) }
      : {}),
    rooms: data.rooms.map(({ wallFootprints, ...room }) =>
      wallFootprints
        ? { ...room, wallFootprints: wallFootprints.map((footprint) => footprint.points) }
        : room,
    ),
  };
}

export function createFirestorePlanRepository(db: Firestore, moveId: string): PlanRepository {
  const ref = doc(db, 'moves', moveId, 'plans', 'apartment');
  return {
    get: async () => {
      const snapshot = await getDoc(ref);
      return snapshot.exists() ? checkStoredPlan(decode(snapshot.data())) : null;
    },
    save: async (plan) => {
      // Preserva os móveis removidos logicamente (o app não os carrega, mas o histórico fica).
      const stored = await getDoc(ref);
      const removed = stored.exists()
        ? ((stored.data() as Partial<PlanDocument>).furniture ?? []).filter(
            (furniture) =>
              isRemoved(furniture) && !plan.furniture.some((item) => item.id === furniture.id),
          )
        : [];
      const document = encode(plan);
      await setDoc(ref, { ...document, furniture: [...document.furniture, ...removed] });
    },
    remove: () => deleteDoc(ref),
  };
}
