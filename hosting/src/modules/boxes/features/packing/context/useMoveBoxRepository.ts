import { useMemo } from 'react';
import { LOCAL_MOVE_ID, useCurrentMove } from '@/modules/moves';
import { useSession } from '@/modules/shell';
import { getFirebase } from '@/shared/config/firebase';
import { createFirestoreBoxRepository } from '../services/firestoreBoxRepository';
import { createLocalBoxRepository } from '../services/localBoxRepository';

export function useMoveBoxRepository() {
  const moveId = useCurrentMove().id;
  const session = useSession();
  const uid = session.status === 'signedIn' ? session.user.uid : null;
  return useMemo(() => {
    const firebase = getFirebase();
    return firebase && uid && moveId !== LOCAL_MOVE_ID
      ? createFirestoreBoxRepository(firebase.db, firebase.storage, moveId, uid)
      : createLocalBoxRepository(window.localStorage);
  }, [moveId, uid]);
}
