import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { getFirebase } from '@/shared/config/firebase';
import { openAiAccountService, type OpenAiAccountSnapshot } from '../services/openAiAccountService';
import {
  fetchOpenAiModelIds,
  latestLuna,
  readOpenAiModelCache,
  writeOpenAiModelCache,
} from '../services/openAiModels';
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
  const base = snapshot?.exists ? snapshot.config : readError || !uid ? empty : legacy;
  const storedModel = snapshot?.exists ? snapshot.storedModel : null;
  const [fetched, setFetched] = useState<{ uid: string; ids: readonly string[] } | null>(null);
  const cached = useMemo(
    () => (uid && base.apiKey ? readOpenAiModelCache(uid) : null),
    [uid, base.apiKey],
  );
  const modelIds = fetched?.uid === uid ? fetched.ids : (cached?.ids ?? null);
  // Without a choice, follow the newest Luna the account can use (the default model otherwise).
  const discovered = storedModel ? null : modelIds && latestLuna(modelIds);
  const config = useMemo(
    () => (discovered ? { ...base, model: discovered } : base),
    [base, discovered],
  );

  const hasKey = Boolean(base.apiKey);
  const cacheFresh = cached?.fresh ?? false;
  useEffect(() => {
    if (!uid || !hasKey || cacheFresh) return;
    const apiKey = base.apiKey;
    const abort = new AbortController();
    fetchOpenAiModelIds(apiKey, abort.signal).then(
      (ids) => {
        writeOpenAiModelCache(uid, ids);
        if (!abort.signal.aborted) setFetched({ uid, ids });
      },
      () => undefined,
    );
    return () => abort.abort();
  }, [uid, hasKey, cacheFresh, base.apiKey]);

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
      storedModel,
      modelIds,
      legacyActive: Boolean(legacy.apiKey && !snapshot?.exists && !readError),
      migrationAvailable: Boolean(legacy.apiKey && snapshot?.confirmed && !snapshot.exists),
      save: async (next: typeof config) => {
        if (!service) return false;
        await service.save(storedModel ? { ...next, model: storedModel } : next);
        return clearLegacyOpenAiStorage(uid);
      },
      remove: async () => {
        if (!service) return false;
        const cleared = clearLegacyOpenAiStorage(uid);
        await service.remove(config.tier, storedModel);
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
      setModel: async (model: string) => {
        if (!service || !snapshot?.exists || !config.apiKey) return false;
        await service.setModel(model);
        return true;
      },
    }),
    [uid, service, config, snapshot, readError, legacy, storedModel, modelIds],
  );
  return <OpenAiAccountContext.Provider value={value}>{children}</OpenAiAccountContext.Provider>;
}
