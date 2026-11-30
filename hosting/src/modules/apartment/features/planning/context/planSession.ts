import { useOutletContext } from 'react-router';
import type { HomeBox } from '@nossa-mudanca/planner-core';
import type { BoxPoseEdit } from '../models/homeBoxes';
import type { ApartmentPlan, WarningsById } from '../models/plan';

/** Plano carregado pela tela de abas e compartilhado com cada aba (via Outlet). */
export interface PlanSession {
  plan: ApartmentPlan;
  /** Projeção do plano com caixas, nunca persistida como móveis. */
  objects: ApartmentPlan;
  boxById: ReadonlyMap<string, HomeBox>;
  editBox: (code: string, edit: BoxPoseEdit) => void;
  editingBox: boolean;
  warnings: WarningsById;
  /** Atualização otimista: mostra a mudança e persiste em seguida. */
  commit: (next: ApartmentPlan) => void;
}

export function usePlanSession(): PlanSession {
  return useOutletContext<PlanSession>();
}
