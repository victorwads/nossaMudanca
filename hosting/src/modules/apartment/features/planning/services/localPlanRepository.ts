import { toJsonPlan } from '../models/plan';
import { checkStoredPlan, type PlanRepository } from './planRepository';

/** Mesma chave lida pelo módulo do caminhão no modo local. */
export const LOCAL_PLAN_KEY = 'nossaMudanca.apartmentPlan.v1';

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Plano no navegador, usado na mudança local (sem Firebase). */
export function createLocalPlanRepository(
  storage: KeyValueStorage,
  key: string = LOCAL_PLAN_KEY,
): PlanRepository {
  function run<T>(operation: () => T): Promise<T> {
    try {
      return Promise.resolve(operation());
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
  }
  return {
    get: () =>
      run(() => {
        const raw = storage.getItem(key);
        return raw ? checkStoredPlan(JSON.parse(raw)) : null;
      }),
    save: (plan) =>
      run(() => {
        storage.setItem(key, JSON.stringify(toJsonPlan(plan)));
      }),
    remove: () =>
      run(() => {
        storage.removeItem(key);
      }),
  };
}
