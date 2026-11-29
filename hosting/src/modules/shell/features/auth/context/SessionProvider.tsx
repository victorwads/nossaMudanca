import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '../models/session';
import { authService } from '../services/authService';
import { SessionContext } from './sessionContext';

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>({ status: 'loading' });
  useEffect(() => authService.subscribe(setSession), []);
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}
