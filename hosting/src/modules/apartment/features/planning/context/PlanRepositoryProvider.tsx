import { Outlet } from 'react-router';
import { useCurrentMove } from '@/modules/moves';
import { useMovePlanRepository } from './useMovePlanRepository';
import { PlanRepositoryContext } from './planRepositoryContext';

/** Elemento de rota: plano do apartamento da mudança atual (Firestore) ou localStorage (mudança local). */
export function PlanRepositoryProvider() {
  const repository = useMovePlanRepository();
  const { id } = useCurrentMove();
  return (
    <PlanRepositoryContext.Provider value={repository}>
      <Outlet key={id} />
    </PlanRepositoryContext.Provider>
  );
}
