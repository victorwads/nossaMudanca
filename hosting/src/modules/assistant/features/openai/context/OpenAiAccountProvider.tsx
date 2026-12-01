import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { getFirebase } from '@/shared/config/firebase';
import { openAiAccountService, type OpenAiAccountSnapshot } from '../services/openAiAccountService';
import {
  clearLegacyOpenAiStorage,
  parseOpenAiStorage,
  readOpenAiStorage,
  watchOpenAiStorage,
} from '../services/openAiDeviceStorage';
import { OpenAiAccountContext } from './OpenAiAccountContext';

const empty = { apiKey: '', tier: 'flex' } as const;

export function OpenAiAccountProvider({
  uid,
  children,
}: {
  uid: string | null;
  children: ReactNode;
}) {
  const firebase = getFirebase();
  const service = useMemo(
    () => (firebase && uid ? openAiAccountService(firebase.db, uid) : null),
    [firebase, uid],
  );
  const [state, setState] = useState<{
    service: typeof service;
    snapshot: OpenAiAccountSnapshot | null;
    error: boolean;
  }>();
  const snapshot = state?.service === service ? state.snapshot : null;
  const readError = state?.service === service && state.error;
  const raw = useSyncExternalStore(
    watchOpenAiStorage,
    () => readOpenAiStorage(uid),
    () => null,
  );
  const legacy = useMemo(() => parseOpenAiStorage(raw), [raw]);
  const config = snapshot?.exists ? snapshot.config : readError || !uid ? empty : legacy;

  useEffect(() => {
    if (!service) return;
    return service.subscribe(
      (next) => setState({ service, snapshot: next, error: false }),
      () => setState({ service, snapshot: null, error: true }),
    );
  }, [service]);

  useEffect(() => {
    // After another device removes the key, never keep or fall back to the old local value.
    if (
      snapshot?.confirmed &&
      !snapshot.pending &&
      snapshot.exists &&
      !snapshot.config.apiKey &&
      raw !== null
    )
      clearLegacyOpenAiStorage(uid);
  }, [uid, raw, snapshot]);

  const value = useMemo(
    () => ({
      uid,
      config,
      snapshot,
      readError,
      legacyActive: Boolean(legacy.apiKey && !snapshot?.exists && !readError),
      migrationAvailable: Boolean(legacy.apiKey && snapshot?.confirmed && !snapshot.exists),
      save: async (next: typeof config) => {
        if (!service) return false;
        await service.save(next);
        return clearLegacyOpenAiStorage(uid);
      },
      remove: async () => {
        if (!service) return false;
        const cleared = clearLegacyOpenAiStorage(uid);
        await service.remove(config.tier);
        return cleared;
      },
      migrate: async () => {
        if (!service || !legacy.apiKey || !snapshot?.confirmed || snapshot.exists) return false;
        if (!(await service.migrate(legacy))) return false;
        return clearLegacyOpenAiStorage(uid);
      },
      setTier: async (tier: typeof config.tier) => {
        if (!service || !snapshot?.exists || !config.apiKey) return false;
        await service.setTier(tier);
        return true;
      },
    }),
    [uid, service, config, snapshot, readError, legacy],
  );
  return <OpenAiAccountContext.Provider value={value}>{children}</OpenAiAccountContext.Provider>;
}
