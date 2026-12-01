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

/** A provider key kept privately in the user's account: users/{uid}/private/{provider}. */
export type CredentialProvider = 'openai' | 'anthropic';

export interface CredentialValues {
  apiKey: string;
  /** Only providers with processing tiers (OpenAI) store one. */
  tier?: string | undefined;
  model?: string | undefined;
}

export interface CredentialSnapshot {
  /** Raw stored values; empty key when the document is absent or removed. */
  values: { apiKey: string; tier: unknown; model: unknown };
  exists: boolean;
  confirmed: boolean;
  pending: boolean;
}

const MODEL_ID = /^[\w.:-]{1,100}$/;
export const parseModelId = (value: unknown): string | null =>
  typeof value === 'string' && MODEL_ID.test(value) ? value : null;

/**
 * One service for every provider key. The document is replaced as a whole on save and on removal
 * so a replaced or removed secret is absent, not merely hidden; firestore.rules validates each shape.
 */
export function credentialAccountService(db: Firestore, uid: string, provider: CredentialProvider) {
  const ref = doc(db, 'users', uid, 'private', provider);
  const stamp = () => ({ ...syncStamp(), updatedAt: serverTimestamp() });
  const credential = (values: CredentialValues) => ({
    apiKey: values.apiKey,
    ...(values.tier ? { tier: values.tier } : {}),
    ...(values.model ? { model: values.model } : {}),
    deleted: false,
    ...stamp(),
  });
  return {
    subscribe: (next: (value: CredentialSnapshot) => void, fail: () => void) =>
      watchLocalCollection(
        documentTarget(ref),
        ref.path,
        (snapshot) => {
          const data = snapshot.docs[0]?.data();
          next({
            exists: data !== undefined,
            confirmed: !snapshot.metadata.fromCache,
            pending: snapshot.metadata.hasPendingWrites,
            values: {
              apiKey: data?.deleted === false && typeof data.apiKey === 'string' ? data.apiKey : '',
              tier: data?.tier,
              model: data?.model,
            },
          });
        },
        fail,
        uid,
      ),
    save: (values: CredentialValues) => setDoc(ref, credential(values)),
    update: (fields: { tier?: string; model?: string }) =>
      updateDoc(ref, { ...fields, ...stamp() }),
    remove: (values: Omit<CredentialValues, 'apiKey'>) =>
      setDoc(ref, {
        ...(values.tier ? { tier: values.tier } : {}),
        ...(values.model ? { model: values.model } : {}),
        deleted: true,
        ...stamp(),
      }),
    // Integrity check only: never overwrite a newer key or resurrect a removed one.
    migrate: (values: CredentialValues) =>
      runTransaction(db, async (transaction) => {
        if ((await transaction.get(ref)).exists()) return false;
        transaction.set(ref, credential(values));
        return true;
      }),
  };
}
