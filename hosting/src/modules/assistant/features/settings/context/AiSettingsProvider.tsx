import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSession } from '@/modules/shell';
import { getFirebase } from '@/shared/config/firebase';
import { DEFAULT_AI_SETTINGS, type AiSettings } from '../models/aiSettings';
import { aiDeviceStorage } from '../services/aiDeviceStorage';
import { createAiSettingsService } from '../services/aiSettingsService';
import { AiSettingsContext, type AiSettingsContextValue } from './aiSettingsContext';

/** Preferências de IA do usuário (users/{uid}.ai) e o consentimento de download deste aparelho. */
export function AiSettingsProvider({ children }: { children: ReactNode }) {
  const session = useSession();
  const uid = session.status === 'signedIn' ? session.user.uid : null;
  const service = useMemo(() => {
    const firebase = getFirebase();
    return firebase && uid ? createAiSettingsService(firebase.db, uid) : null;
  }, [uid]);
  const [loaded, setLoaded] = useState<{ uid: string; settings: AiSettings } | null>(null);
  const [modelConsent, setConsentState] = useState(aiDeviceStorage.hasModelConsent);

  useEffect(() => {
    if (!service || !uid) return;
    return service.subscribe(
      (settings) => {
        setLoaded({ uid, settings });
      },
      () => undefined,
    );
  }, [service, uid]);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === aiDeviceStorage.consentKey || event.key === null)
        setConsentState(aiDeviceStorage.hasModelConsent());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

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
  const setModelConsent = useCallback((value: boolean) => {
    aiDeviceStorage.setModelConsent(value);
    setConsentState(value);
  }, []);

  const value = useMemo<AiSettingsContextValue>(
    () => ({
      available: service !== null,
      uid,
      settings,
      update,
      modelConsent,
      setModelConsent,
    }),
    [service, uid, settings, update, modelConsent, setModelConsent],
  );
  return <AiSettingsContext.Provider value={value}>{children}</AiSettingsContext.Provider>;
}
