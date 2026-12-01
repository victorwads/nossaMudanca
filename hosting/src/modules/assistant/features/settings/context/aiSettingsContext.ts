import { createContext, useContext } from 'react';
import { DEFAULT_AI_SETTINGS, type AiSettings } from '../models/aiSettings';

export interface AiSettingsContextValue {
  /** Usuário logado no Firebase (mudança local não tem IA). */
  available: boolean;
  /** O uid do documento users/{uid} (para o consumo). */
  uid: string | null;
  settings: AiSettings;
  update: (patch: Partial<AiSettings>) => void;
}

export const AiSettingsContext = createContext<AiSettingsContextValue>({
  available: false,
  uid: null,
  settings: DEFAULT_AI_SETTINGS,
  update: () => undefined,
});

export function useAiSettings(): AiSettingsContextValue {
  return useContext(AiSettingsContext);
}
