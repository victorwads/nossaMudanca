import { useEffect, useState, type ReactNode } from 'react';
import { useSession } from '@/modules/shell';
import { createAppUploadQueue } from '../services/appUploadQueue';
import { UploadQueueContext } from './uploadQueueContext';

/**
 * Fila global de envios no nível do App: sobrevive à troca de aba/tela, retoma ao abrir o app
 * e quando a internet volta, e avisa antes de fechar a página se algo ainda não foi salvo.
 */
export function UploadQueueProvider({ children }: { children: ReactNode }) {
  const session = useSession();
  const uid = session.status === 'signedIn' ? session.user.uid : null;
  const [queue] = useState(createAppUploadQueue);

  useEffect(() => {
    queue?.setUser(uid);
  }, [queue, uid]);

  useEffect(() => {
    if (!queue) return;
    void queue.start();
    const online = () => {
      queue.retryAll();
    };
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (queue.hasUnsaved()) event.preventDefault();
    };
    window.addEventListener('online', online);
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('beforeunload', beforeUnload);
    };
  }, [queue]);

  return <UploadQueueContext.Provider value={queue}>{children}</UploadQueueContext.Provider>;
}
