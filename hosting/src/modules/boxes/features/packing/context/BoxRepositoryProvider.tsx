import { useMemo } from 'react';
import { Outlet } from 'react-router';
import { LOCAL_MOVE_ID, useCurrentMove } from '@/modules/moves';
import { useSession } from '@/modules/shell';
import { getFirebase } from '@/shared/config/firebase';
import { PhotoRepositoryContext } from '../../photos/context/photoRepositoryContext';
import { createFirestorePhotoRepository } from '../../photos/services/firestorePhotoRepository';
import { createFirestoreBoxRepository } from '../services/firestoreBoxRepository';
import { createLocalBoxRepository } from '../services/localBoxRepository';
import { BoxRepositoryContext } from './boxRepositoryContext';

/** Elemento de rota: caixas e fotos da mudança atual (Firestore/Storage) ou localStorage (mudança local). */
export function BoxRepositoryProvider() {
  const moveId = useCurrentMove().id;
  const session = useSession();
  const uid = session.status === 'signedIn' ? session.user.uid : null;
  const repositories = useMemo(() => {
    const firebase = getFirebase();
    if (firebase && uid && moveId !== LOCAL_MOVE_ID) {
      return {
        boxes: createFirestoreBoxRepository(firebase.db, firebase.storage, moveId, uid),
        photos: createFirestorePhotoRepository(firebase.db, firebase.storage, moveId, uid),
      };
    }
    return { boxes: createLocalBoxRepository(window.localStorage), photos: null };
  }, [moveId, uid]);
  return (
    <BoxRepositoryContext.Provider value={repositories.boxes}>
      <PhotoRepositoryContext.Provider value={repositories.photos}>
        <Outlet />
      </PhotoRepositoryContext.Provider>
    </BoxRepositoryContext.Provider>
  );
}
