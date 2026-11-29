import type { TruckPlan, TruckSources } from '../models/truckPlan';

/** Persistência do plano do caminhão e leitura das fontes da carga. Implementações: Firestore e localStorage. */
export interface TruckPlanRepository {
  /** Caixas da mudança e móveis do plano do apartamento (null quando não há plano). */
  loadSources(): Promise<TruckSources>;
  /** Plano salvo; null quando ainda não existe. */
  loadPlan(): Promise<TruckPlan | null>;
  savePlan(plan: TruckPlan): Promise<void>;
}
