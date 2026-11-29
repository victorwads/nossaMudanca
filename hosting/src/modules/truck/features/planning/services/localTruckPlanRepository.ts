import type { Furniture, TruckBoxInput } from '@nossa-mudanca/planner-core';
import { goesInTruck } from '@nossa-mudanca/app-tools';
import type { TruckPlan } from '../models/truckPlan';
import {
  fromPlanDocument,
  toPlanDocument,
  type TruckPlanDocument,
} from './firestoreTruckPlanRepository';
import type { TruckPlanRepository } from './truckPlanRepository';

/** Chaves do modo local (sem Firebase): caixas e planta são gravadas pelos seus módulos. */
export const LOCAL_KEYS = {
  boxes: 'nossaMudanca.boxes.v1',
  apartment: 'nossaMudanca.apartmentPlan.v1',
  truck: 'nossaMudanca.truckPlan.v1',
};

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

interface StoredBox {
  code: string;
  name?: string;
  category?: string;
  dimensions?: TruckBoxInput['dimensions'];
  parentBoxCode?: string | null;
  transport?: 'truck' | 'car';
}

const parse = (raw: string | null): unknown => {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
};

export function createLocalTruckPlanRepository(
  storage: KeyValueStorage,
  now: () => string = () => new Date().toISOString(),
): TruckPlanRepository {
  return {
    loadSources: () => {
      const stored = parse(storage.getItem(LOCAL_KEYS.boxes)) as { boxes?: StoredBox[] } | null;
      const apartment = parse(storage.getItem(LOCAL_KEYS.apartment)) as {
        furniture?: Furniture[];
      } | null;
      // Só caixas de primeiro nível que vão no caminhão (sem carro e internas).
      const boxes = (stored?.boxes ?? [])
        .filter((b) => goesInTruck({ ...b }))
        .map((b): TruckBoxInput => {
          const box: TruckBoxInput = { code: b.code, dimensions: b.dimensions ?? null };
          if (b.name) box.name = b.name + ' (' + b.code + ')';
          if (b.category) box.category = b.category;
          return box;
        });
      return Promise.resolve({
        boxes,
        furniture: apartment ? (apartment.furniture ?? []) : null,
      });
    },
    loadPlan: () => {
      const data = parse(storage.getItem(LOCAL_KEYS.truck)) as TruckPlanDocument | null;
      return Promise.resolve(data ? fromPlanDocument(data) : null);
    },
    savePlan: (plan: TruckPlan) => {
      storage.setItem(LOCAL_KEYS.truck, JSON.stringify(toPlanDocument(plan, now(), 'local')));
      return Promise.resolve();
    },
  };
}
