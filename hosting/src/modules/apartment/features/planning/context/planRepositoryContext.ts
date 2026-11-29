import { createContext, useContext } from 'react';
import type { PlanRepository } from '../services/planRepository';

export const PlanRepositoryContext = createContext<PlanRepository | null>(null);

export function usePlanRepository(): PlanRepository {
  const repository = useContext(PlanRepositoryContext);
  if (!repository)
    throw new Error('usePlanRepository deve ser usado dentro de PlanRepositoryProvider.');
  return repository;
}
