import { useMemo } from 'react';
import { Outlet } from 'react-router';
import { LOCAL_MOVE_ID, useCurrentMove } from '@/modules/moves';
import { useSession } from '@/modules/shell';
import { getFirebase } from '@/shared/config/firebase';
import { createFirestorePlanRepository } from '../services/firestorePlanRepository';
import { createLocalPlanRepository } from '../services/localPlanRepository';
import { PlanRepositoryContext } from './planRepositoryContext';

/** Elemento de rota: plano do apartamento da mudança atual (Firestore) ou localStorage (mudança local). */
export function PlanRepositoryProvider() {
  const moveId = useCurrentMove().id;
  const session = useSession();
  const signedIn = session.status === 'signedIn';
  const repository = useMemo(() => {
    const firebase = getFirebase();
    if (firebase && signedIn && moveId !== LOCAL_MOVE_ID)
      return createFirestorePlanRepository(firebase.db, moveId);
    return createLocalPlanRepository(window.localStorage);
  }, [moveId, signedIn]);
  return (
    <PlanRepositoryContext.Provider value={repository}>
      <Outlet />
    </PlanRepositoryContext.Provider>
  );
}
