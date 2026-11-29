import { useMemo } from 'react';
import { Outlet } from 'react-router';
import { LOCAL_MOVE_ID, useCurrentMove } from '@/modules/moves';
import { getFirebase } from '@/shared/config/firebase';
import { createFirestoreBoxRepository } from '../services/firestoreBoxRepository';
import { createLocalBoxRepository } from '../services/localBoxRepository';
import { BoxRepositoryContext } from './boxRepositoryContext';

/** Elemento de rota: caixas da mudança atual no Firestore, ou no localStorage (mudança local). */
export function BoxRepositoryProvider() {
  const moveId = useCurrentMove().id;
  const repository = useMemo(() => {
    const firebase = getFirebase();
    if (firebase && moveId !== LOCAL_MOVE_ID)
      return createFirestoreBoxRepository(firebase.db, moveId);
    return createLocalBoxRepository(window.localStorage);
  }, [moveId]);
  return (
    <BoxRepositoryContext.Provider value={repository}>
      <Outlet />
    </BoxRepositoryContext.Provider>
  );
}
