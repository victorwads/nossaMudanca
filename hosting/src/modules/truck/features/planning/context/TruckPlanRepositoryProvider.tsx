import { useMemo } from 'react';
import { Outlet } from 'react-router';
import { LOCAL_MOVE_ID, useCurrentMove } from '@/modules/moves';
import { useSession } from '@/modules/shell';
import { getFirebase } from '@/shared/config/firebase';
import { createFirestoreTruckPlanRepository } from '../services/firestoreTruckPlanRepository';
import { createLocalTruckPlanRepository } from '../services/localTruckPlanRepository';
import { TruckPlanRepositoryContext } from './truckPlanRepositoryContext';

/** Elemento de rota: plano do caminhão da mudança atual (Firestore) ou localStorage (mudança local). */
export function TruckPlanRepositoryProvider() {
  const moveId = useCurrentMove().id;
  const session = useSession();
  const uid = session.status === 'signedIn' ? session.user.uid : null;
  const repository = useMemo(() => {
    const firebase = getFirebase();
    if (firebase && uid && moveId !== LOCAL_MOVE_ID)
      return createFirestoreTruckPlanRepository(firebase.db, moveId, uid);
    return createLocalTruckPlanRepository(window.localStorage);
  }, [moveId, uid]);
  return (
    <TruckPlanRepositoryContext.Provider value={repository}>
      <Outlet />
    </TruckPlanRepositoryContext.Provider>
  );
}
