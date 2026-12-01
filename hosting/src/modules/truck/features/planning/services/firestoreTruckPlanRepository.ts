import {
  readLocalCollection,
  readLocalDocument,
  syncStamp,
} from '@/shared/config/firestoreLocalFirst';
import { collection, doc, setDoc, type Firestore } from 'firebase/firestore';
import { furnitureSchema, type TruckBoxInput } from '@nossa-mudanca/planner-core';
import { goesInTruck, goesInCar } from '@nossa-mudanca/app-tools';
import {
  DEFAULT_TRUCK_CONFIG,
  presetOf,
  type SavedLoad,
  type TruckConfig,
  type TruckPlan,
} from '../models/truckPlan';
import type { TruckPlanRepository } from './truckPlanRepository';

/** Projeção de `moves/{moveId}/boxes/{code}` usada na carga (ver docs/data-model.md). */
interface BoxDocument {
  code: string;
  /** Exclusão lógica (MCP): caixas/móveis com deletedAt não entram na carga. */
  deletedAt?: string;
  name?: string;
  category?: string;
  dimensions?: { widthCm: number; heightCm: number; depthCm: number } | null;
  /** Caixa dentro de outra não entra na carga. */
  parentBoxCode?: string | null;
  transport?: 'truck' | 'car';
}

/** Documento `moves/{moveId}/plans/truck`. */
export interface TruckPlanDocument {
  version: 1;
  updatedAt?: string;
  updatedBy?: string;
  truck?: TruckConfig['truck'];
  truckPreset?: TruckConfig['preset'];
  defaultBoxCm?: TruckConfig['defaultBoxCm'];
  placements?: SavedLoad['placements'];
  unplaced?: SavedLoad['unplaced'];
  computedAt?: string;
  signature?: string;
  loadTruck?: SavedLoad['truck'];
}

/** Remove `undefined` (o Firestore não aceita) mantendo números, textos e arrays. */
const clean = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export function toPlanDocument(
  plan: TruckPlan,
  updatedAt: string,
  updatedBy: string,
): TruckPlanDocument {
  const document: TruckPlanDocument = {
    version: 1,
    updatedAt,
    updatedBy,
    truck: plan.config.truck,
    truckPreset: plan.config.preset,
    defaultBoxCm: plan.config.defaultBoxCm,
  };
  if (plan.load) {
    document.placements = plan.load.placements;
    document.unplaced = plan.load.unplaced;
    document.computedAt = plan.load.computedAt;
    document.signature = plan.load.signature;
    document.loadTruck = plan.load.truck;
  }
  return clean(document);
}

export function fromPlanDocument(data: TruckPlanDocument): TruckPlan {
  const truck = data.truck ?? DEFAULT_TRUCK_CONFIG.truck;
  const config: TruckConfig = {
    truck,
    preset: data.truckPreset ?? presetOf(truck),
    defaultBoxCm: data.defaultBoxCm ?? DEFAULT_TRUCK_CONFIG.defaultBoxCm,
  };
  const load: SavedLoad | null = data.placements
    ? {
        placements: data.placements,
        unplaced: data.unplaced ?? [],
        computedAt: data.computedAt ?? data.updatedAt ?? '',
        signature: data.signature ?? '',
        truck: data.loadTruck ?? truck,
      }
    : null;
  return { config, load };
}

const toBoxInput = (data: BoxDocument): TruckBoxInput => {
  const box: TruckBoxInput = { code: data.code, dimensions: data.dimensions ?? null };
  if (data.name) box.name = data.name + ' (' + data.code + ')';
  if (data.category) box.category = data.category;
  return box;
};

const bySequence = (a: TruckBoxInput, b: TruckBoxInput) =>
  a.code.localeCompare(b.code, 'en', { numeric: true });

/** Plano em `moves/{moveId}/plans/truck`; lê caixas e `plans/apartment` da mesma mudança. */
export function createFirestoreTruckPlanRepository(
  db: Firestore,
  moveId: string,
  userId: string,
  now: () => string = () => new Date().toISOString(),
): TruckPlanRepository {
  const move = doc(db, 'moves', moveId);
  const planRef = doc(move, 'plans', 'truck');
  return {
    loadSources: async () => {
      const [boxes, apartment] = await Promise.all([
        readLocalCollection(collection(move, 'boxes')),
        readLocalDocument(doc(move, 'plans', 'apartment')),
      ]);
      const plan =
        apartment && !apartment.data()?.deletedAt
          ? (apartment.data() as { furniture?: { deletedAt?: string }[] })
          : null;
      const rows = boxes.docs.map((d) => ({ ...(d.data() as BoxDocument), code: d.id }));
      return {
        boxes: rows.filter(goesInTruck).map(toBoxInput).sort(bySequence),
        carBoxes: rows.filter(goesInCar).map(toBoxInput).sort(bySequence),
        furniture: plan
          ? (plan.furniture ?? [])
              .filter((f) => !f.deletedAt)
              .flatMap((f) => {
                const parsed = furnitureSchema.safeParse(f);
                return parsed.success ? [parsed.data] : [];
              })
          : null,
      };
    },
    loadPlan: async () => {
      const snapshot = await readLocalDocument(planRef);
      return snapshot && !snapshot.data()?.deletedAt
        ? fromPlanDocument(snapshot.data() as TruckPlanDocument)
        : null;
    },
    savePlan: async (plan) => {
      await setDoc(planRef, { ...toPlanDocument(plan, now(), userId), ...syncStamp() });
    },
  };
}
