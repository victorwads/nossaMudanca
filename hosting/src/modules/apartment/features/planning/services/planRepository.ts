import { parseApartmentPlan } from '@nossa-mudanca/planner-core';
import type { ApartmentPlan } from '../models/plan';

/** Persistência do plano do apartamento da mudança atual. Implementações: Firestore e localStorage. */
export interface PlanRepository {
  /** Plano salvo, ou null quando ainda não há plano. Rejeita com PlanFormatError se estiver inválido. */
  get(): Promise<ApartmentPlan | null>;
  save(plan: ApartmentPlan): Promise<void>;
  /** Apaga o plano (para importar outro). */
  remove(): Promise<void>;
}

/** O plano salvo não está no formato esperado (ex.: gravado à mão ou por versão antiga). */
export class PlanFormatError extends Error {
  constructor(
    readonly errors: string[],
    readonly data: unknown,
  ) {
    super(errors.join('\n'));
    this.name = 'PlanFormatError';
  }
}

/** Valida o que foi lido do armazenamento (o plano vem de arquivos enviados por pessoas). */
export function checkStoredPlan(data: unknown): ApartmentPlan {
  const result = parseApartmentPlan(data);
  if (!result.ok) throw new PlanFormatError(result.errors, data);
  return result.plan;
}
