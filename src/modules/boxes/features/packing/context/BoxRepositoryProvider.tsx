import { useMemo } from 'react';
import { Outlet } from 'react-router';
import { useSession } from '@/modules/shell';
import { getFirebase } from '@/shared/config/firebase';
import { createFirestoreBoxRepository } from '../services/firestoreBoxRepository';
import { createLocalBoxRepository } from '../services/localBoxRepository';
import { BoxRepositoryContext } from './boxRepositoryContext';

/** Elemento de rota: escolhe Firestore (sessão autenticada) ou localStorage (modo local). */
export function BoxRepositoryProvider() {
  const session = useSession();
  const uid = session.status === 'signedIn' ? session.user.uid : null;
  const repository = useMemo(() => {
    const firebase = getFirebase();
    if (firebase && uid) return createFirestoreBoxRepository(firebase.db, uid);
    return createLocalBoxRepository(window.localStorage);
  }, [uid]);
  return (
    <BoxRepositoryContext.Provider value={repository}>
      <Outlet />
    </BoxRepositoryContext.Provider>
  );
}
