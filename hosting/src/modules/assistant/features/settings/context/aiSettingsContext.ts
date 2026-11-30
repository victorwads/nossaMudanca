import { createContext, useContext } from 'react';
import { DEFAULT_AI_SETTINGS, type AiSettings } from '../models/aiSettings';

export interface AiSettingsContextValue {
  /** Usuário logado no Firebase (mudança local não tem IA). */
  available: boolean;
  /** O uid do documento users/{uid} (para o consumo). */
  uid: string | null;
  settings: AiSettings;
  update: (patch: Partial<AiSettings>) => void;
  /** Este aparelho aceitou baixar o modelo (ou ele já está em cache). */
  modelConsent: boolean;
  setModelConsent: (value: boolean) => void;
}

export const AiSettingsContext = createContext<AiSettingsContextValue>({
  available: false,
  uid: null,
  settings: DEFAULT_AI_SETTINGS,
  update: () => undefined,
  modelConsent: false,
  setModelConsent: () => undefined,
});

export function useAiSettings(): AiSettingsContextValue {
  return useContext(AiSettingsContext);
}
