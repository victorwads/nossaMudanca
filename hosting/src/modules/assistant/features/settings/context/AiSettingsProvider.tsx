import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AnthropicAccountProvider } from '../../anthropic/context/AnthropicAccountProvider';
import { OpenAiAccountProvider } from '../../openai/context/OpenAiAccountProvider';
import { useSession } from '@/modules/shell';
import { getFirebase } from '@/shared/config/firebase';
import { DEFAULT_AI_SETTINGS, type AiSettings } from '../models/aiSettings';
import { createAiSettingsService } from '../services/aiSettingsService';
import { AiSettingsContext, type AiSettingsContextValue } from './aiSettingsContext';

/** Preferências de IA do usuário (users/{uid}.ai). */
export function AiSettingsProvider({ children }: { children: ReactNode }) {
  const session = useSession();
  const uid = session.status === 'signedIn' ? session.user.uid : null;
  const service = useMemo(() => {
    const firebase = getFirebase();
    return firebase && uid ? createAiSettingsService(firebase.db, uid) : null;
  }, [uid]);
  const [loaded, setLoaded] = useState<{ uid: string; settings: AiSettings } | null>(null);

  useEffect(() => {
    if (!service || !uid) return;
    return service.subscribe(
      (settings) => {
        setLoaded({ uid, settings });
      },
      () => undefined,
    );
  }, [service, uid]);

  const settings = loaded?.uid === uid ? loaded.settings : DEFAULT_AI_SETTINGS;
  const update = useCallback(
    (patch: Partial<AiSettings>) => {
      if (!service || !uid) return;
      const next = { ...settings, ...patch };
      setLoaded({ uid, settings: next });
      service.save(patch, new Date().toISOString());
    },
    [service, uid, settings],
  );
  const value = useMemo<AiSettingsContextValue>(
    () => ({
      available: service !== null,
      uid,
      settings,
      update,
    }),
    [service, uid, settings, update],
  );
  return (
    <AiSettingsContext.Provider value={value}>
      <OpenAiAccountProvider uid={uid}>
        <AnthropicAccountProvider uid={uid}>{children}</AnthropicAccountProvider>
      </OpenAiAccountProvider>
    </AiSettingsContext.Provider>
  );
}
