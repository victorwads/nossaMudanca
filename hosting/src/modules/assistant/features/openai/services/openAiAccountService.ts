import {
  documentTarget,
  syncStamp,
  watchLocalCollection,
} from '@/shared/config/firestoreLocalFirst';
import {
  doc,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import { parseOpenAiModel, type OpenAiDeviceConfig, type OpenAiTier } from './openAiDeviceStorage';

export interface OpenAiAccountSnapshot {
  config: OpenAiDeviceConfig;
  /** The model the user picked; null while the default applies. */
  storedModel: string | null;
  exists: boolean;
  confirmed: boolean;
  pending: boolean;
}

export function openAiAccountService(db: Firestore, uid: string) {
  const ref = doc(db, 'users', uid, 'private', 'openai');
  const stamp = () => ({ ...syncStamp(), updatedAt: serverTimestamp() });
  const credential = (config: OpenAiDeviceConfig) => ({
    apiKey: config.apiKey,
    tier: config.tier,
    ...(config.model ? { model: config.model } : {}),
    deleted: false,
    ...stamp(),
  });
  return {
    subscribe: (next: (value: OpenAiAccountSnapshot) => void, fail: () => void) =>
      watchLocalCollection(
        documentTarget(ref),
        ref.path,
        (snapshot) => {
          const data = snapshot.docs[0]?.data();
          const storedModel = parseOpenAiModel(data?.model);
          next({
            storedModel,
            exists: data !== undefined,
            confirmed: !snapshot.metadata.fromCache,
            pending: snapshot.metadata.hasPendingWrites,
            config: {
              apiKey: data?.deleted === false && typeof data.apiKey === 'string' ? data.apiKey : '',
              tier: data?.tier === 'default' ? 'default' : 'flex',
              ...(storedModel ? { model: storedModel } : {}),
            },
          });
        },
        fail,
        uid,
      ),
    save: (config: OpenAiDeviceConfig) => setDoc(ref, credential(config)),
    setTier: (tier: OpenAiTier) => updateDoc(ref, { tier, ...stamp() }),
    setModel: (model: string) => updateDoc(ref, { model, ...stamp() }),
    // Replace the entire document so the previous secret is absent, not merely hidden.
    remove: (tier: OpenAiTier, model?: string | null) =>
      setDoc(ref, { tier, ...(model ? { model } : {}), deleted: true, ...stamp() }),
    // Integrity check only: never overwrite a newer key or resurrect a removed one.
    migrate: (config: OpenAiDeviceConfig) =>
      runTransaction(db, async (transaction) => {
        if ((await transaction.get(ref)).exists()) return false;
        transaction.set(ref, credential(config));
        return true;
      }),
  };
}
