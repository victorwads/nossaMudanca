import { createContext, useContext } from 'react';
import type { BoxRepository } from '../services/boxRepository';

export const BoxRepositoryContext = createContext<BoxRepository | null>(null);

export function useBoxRepository(): BoxRepository {
  const repository = useContext(BoxRepositoryContext);
  if (!repository)
    throw new Error('useBoxRepository deve ser usado dentro de BoxRepositoryProvider.');
  return repository;
}
