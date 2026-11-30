import { useMemo } from 'react';
import { LOCAL_MOVE_ID, useCurrentMove } from '@/modules/moves';
import { useSession } from '@/modules/shell';
import { getFirebase } from '@/shared/config/firebase';
import { createFirestorePlanRepository } from '../services/firestorePlanRepository';
import { createLocalPlanRepository } from '../services/localPlanRepository';

export function useMovePlanRepository() {
  const moveId = useCurrentMove().id;
  const signedIn = useSession().status === 'signedIn';
  return useMemo(() => {
    const firebase = getFirebase();
    return firebase && signedIn && moveId !== LOCAL_MOVE_ID
      ? createFirestorePlanRepository(firebase.db, moveId)
      : createLocalPlanRepository(window.localStorage);
  }, [moveId, signedIn]);
}
