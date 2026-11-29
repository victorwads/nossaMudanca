import { createContext, useContext } from 'react';
import type { TruckPlanRepository } from '../services/truckPlanRepository';

export const TruckPlanRepositoryContext = createContext<TruckPlanRepository | null>(null);

export function useTruckPlanRepository(): TruckPlanRepository {
  const repository = useContext(TruckPlanRepositoryContext);
  if (!repository)
    throw new Error('useTruckPlanRepository deve ser usado dentro de TruckPlanRepositoryProvider.');
  return repository;
}
