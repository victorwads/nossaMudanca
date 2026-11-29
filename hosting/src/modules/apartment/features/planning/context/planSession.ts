import { useOutletContext } from 'react-router';
import type { ApartmentPlan, WarningsById } from '../models/plan';

/** Plano carregado pela tela de abas e compartilhado com cada aba (via Outlet). */
export interface PlanSession {
  plan: ApartmentPlan;
  warnings: WarningsById;
  /** Atualização otimista: mostra a mudança e persiste em seguida. */
  commit: (next: ApartmentPlan) => void;
}

export function usePlanSession(): PlanSession {
  return useOutletContext<PlanSession>();
}
