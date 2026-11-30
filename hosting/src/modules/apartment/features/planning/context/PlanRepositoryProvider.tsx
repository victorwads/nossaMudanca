import { Outlet } from 'react-router';
import { useMovePlanRepository } from './useMovePlanRepository';
import { PlanRepositoryContext } from './planRepositoryContext';

/** Elemento de rota: plano do apartamento da mudança atual (Firestore) ou localStorage (mudança local). */
export function PlanRepositoryProvider() {
  const repository = useMovePlanRepository();
  return (
    <PlanRepositoryContext.Provider value={repository}>
      <Outlet />
    </PlanRepositoryContext.Provider>
  );
}
