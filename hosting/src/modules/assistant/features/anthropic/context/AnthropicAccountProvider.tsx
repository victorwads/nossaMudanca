import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { getFirebase } from '@/shared/config/firebase';
import {
  anthropicAccountService,
  type AnthropicAccountSnapshot,
} from '../services/anthropicAccountService';
import {
  fetchAnthropicModelIds,
  latestHaiku,
  readAnthropicModelCache,
  writeAnthropicModelCache,
} from '../services/anthropicModels';
import { AnthropicAccountContext } from './AnthropicAccountContext';

const empty = { apiKey: '' } as const;

export function AnthropicAccountProvider({
  uid,
  children,
}: {
  uid: string | null;
  children: ReactNode;
}) {
  const firebase = getFirebase();
  const service = useMemo(
    () => (firebase && uid ? anthropicAccountService(firebase.db, uid) : null),
    [firebase, uid],
  );
  const [state, setState] = useState<{
    service: typeof service;
    snapshot: AnthropicAccountSnapshot | null;
    error: boolean;
  }>();
  const snapshot = state?.service === service ? state.snapshot : null;
  const readError = state?.service === service && state.error;
  const base = snapshot?.exists ? snapshot.config : empty;
  const storedModel = snapshot?.exists ? snapshot.storedModel : null;
  const [fetched, setFetched] = useState<{ uid: string; ids: readonly string[] } | null>(null);
  const hasKey = Boolean(base.apiKey);
  const cached = useMemo(
    () => (uid && hasKey ? readAnthropicModelCache(uid) : null),
    [uid, hasKey],
  );
  const modelIds = fetched?.uid === uid ? fetched.ids : (cached?.ids ?? null);
  // Without a choice, follow the newest Haiku the account can use (the default model otherwise).
  const discovered = storedModel ? null : modelIds && latestHaiku(modelIds);
  const config = useMemo(
    () => (discovered ? { ...base, model: discovered } : base),
    [base, discovered],
  );

  useEffect(() => {
    if (!service) return;
    return service.subscribe(
      (next) => setState({ service, snapshot: next, error: false }),
      () => setState({ service, snapshot: null, error: true }),
    );
  }, [service]);

  const cacheFresh = cached?.fresh ?? false;
  useEffect(() => {
    if (!uid || !hasKey || cacheFresh) return;
    const abort = new AbortController();
    fetchAnthropicModelIds(base.apiKey, abort.signal).then(
      (ids) => {
        writeAnthropicModelCache(uid, ids);
        if (!abort.signal.aborted) setFetched({ uid, ids });
      },
      () => undefined,
    );
    return () => abort.abort();
  }, [uid, hasKey, cacheFresh, base.apiKey]);

  const value = useMemo(
    () => ({
      uid,
      config,
      snapshot,
      readError,
      storedModel,
      modelIds,
      save: async (apiKey: string) => {
        if (!service) return false;
        await service.save({ apiKey, ...(storedModel ? { model: storedModel } : {}) });
        return true;
      },
      remove: async () => {
        if (!service) return false;
        await service.remove(storedModel);
        return true;
      },
      setModel: async (model: string) => {
        if (!service || !snapshot?.exists || !config.apiKey) return false;
        await service.setModel(model);
        return true;
      },
    }),
    [uid, service, config, snapshot, readError, storedModel, modelIds],
  );
  return (
    <AnthropicAccountContext.Provider value={value}>{children}</AnthropicAccountContext.Provider>
  );
}
