import { doc, onSnapshot, setDoc, type Firestore } from 'firebase/firestore';
import { parseAiSettings, type AiSettings } from '../models/aiSettings';

/** Preferências de IA em users/{uid}.ai (valem em todos os aparelhos do usuário). */
export function createAiSettingsService(db: Firestore, uid: string) {
  const user = doc(db, 'users', uid);
  return {
    subscribe: (onChange: (settings: AiSettings) => void, onError: () => void): (() => void) =>
      onSnapshot(
        user,
        (snapshot) => {
          onChange(parseAiSettings((snapshot.data() as { ai?: unknown } | undefined)?.ai));
        },
        onError,
      ),
    /** Grava sem esperar o servidor (offline a mudança vale localmente e sincroniza depois). */
    save: (settings: Partial<AiSettings>, now: string): void => {
      setDoc(user, { ai: { ...settings, updatedAt: now } }, { merge: true }).catch(() => undefined);
    },
  };
}

export type AiSettingsService = ReturnType<typeof createAiSettingsService>;
