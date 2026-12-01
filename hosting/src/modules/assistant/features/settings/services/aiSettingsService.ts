import {
  documentTarget,
  watchLocalCollection,
  syncStamp,
} from '@/shared/config/firestoreLocalFirst';
import { doc, setDoc, type Firestore } from 'firebase/firestore';
import { parseAiSettings, type AiSettings } from '../models/aiSettings';

/** Preferências de IA em users/{uid}.ai (valem em todos os aparelhos do usuário). */
export function createAiSettingsService(db: Firestore, uid: string) {
  const user = doc(db, 'users', uid);
  return {
    subscribe: (onChange: (settings: AiSettings) => void, onError: () => void): (() => void) =>
      watchLocalCollection(
        documentTarget(user),
        user.path,
        (snapshot) => {
          onChange(parseAiSettings((snapshot.docs[0]?.data() as { ai?: unknown } | undefined)?.ai));
        },
        onError,
        uid,
      ),
    /** Grava sem esperar o servidor (offline a mudança vale localmente e sincroniza depois). */
    save: (settings: Partial<AiSettings>, now: string): void => {
      setDoc(
        user,
        { ai: { ...settings, updatedAt: now }, updatedAt: now, ...syncStamp() },
        { merge: true },
      ).catch(() => undefined);
    },
  };
}

export type AiSettingsService = ReturnType<typeof createAiSettingsService>;
