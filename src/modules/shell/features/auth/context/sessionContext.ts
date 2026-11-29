import { createContext, useContext } from 'react';
import type { Session } from '../models/session';

export const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession deve ser usado dentro de SessionProvider.');
  return session;
}
