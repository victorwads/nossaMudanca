import { syncStamp } from '@/shared/config/firestoreLocalFirst';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
  terminate,
} from 'firebase/firestore';
import { afterAll, describe, expect, it } from 'vitest';
import { openAiAccountService } from './openAiAccountService';

const emulator = process.env.FIRESTORE_EMULATOR_HOST;
const fixture = `openai_credential_${crypto.randomUUID()}`;
const owner = `${fixture}_owner`;
const other = `${fixture}_other`;
const denied = { code: 'permission-denied' };

const sessions: (() => Promise<void>)[] = [];
function database(uid: string) {
  const [host, port] = emulator?.split(':') ?? [];
  if (!host || !port) throw new Error('Set FIRESTORE_EMULATOR_HOST to run rules tests');
  const app = initializeApp({ projectId: 'nossamudanca' }, crypto.randomUUID());
  const db = getFirestore(app);
  connectFirestoreEmulator(db, host, +port, { mockUserToken: { user_id: uid } });
  sessions.push(async () => {
    await terminate(db);
    await deleteApp(app);
  });
  return db;
}

describe.skipIf(!emulator)('private OpenAI credential rules (emulator)', () => {
  afterAll(async () => {
    await Promise.all(sessions.map((close) => close()));
  });
  const credential = (extra: Record<string, unknown> = {}) => ({
    apiKey: 'sk-test-fixture',
    tier: 'flex',
    deleted: false,
    updatedAt: serverTimestamp(),
    ...syncStamp(),
    ...extra,
  });

  it('keeps the chosen model with the key, validates it and hides it from other accounts', async () => {
    const db = database(owner);
    const ref = doc(db, 'users', owner, 'private', 'openai');
    await setDoc(ref, credential());
    await setDoc(ref, credential({ model: 'gpt-6-luna' }));
    await openAiAccountService(db, owner).setModel('gpt-6-sol');
    expect((await getDoc(ref)).data()).toMatchObject({
      model: 'gpt-6-sol',
      apiKey: 'sk-test-fixture',
    });
    await expect(setDoc(ref, credential({ model: '' }))).rejects.toMatchObject(denied);
    await expect(setDoc(ref, credential({ model: 'x'.repeat(101) }))).rejects.toMatchObject(denied);
    await expect(setDoc(ref, credential({ model: 7 }))).rejects.toMatchObject(denied);
    await expect(setDoc(ref, credential({ unexpected: true }))).rejects.toMatchObject(denied);
    const foreign = doc(database(other), 'users', owner, 'private', 'openai');
    await expect(getDoc(foreign)).rejects.toMatchObject(denied);
    await expect(
      openAiAccountService(database(other), owner).setModel('gpt-6-luna'),
    ).rejects.toMatchObject(denied);
  }, 20000);

  it('stores the model through the account service and keeps it when the key is removed', async () => {
    const db = database(owner);
    const service = openAiAccountService(db, owner);
    await service.save({ apiKey: 'sk-test-fixture', tier: 'default', model: 'gpt-6.1-luna' });
    await service.setModel('gpt-6-luna');
    await service.remove('default', 'gpt-6-luna');
    const data = (await getDoc(doc(db, 'users', owner, 'private', 'openai'))).data();
    expect(data).toMatchObject({ deleted: true, model: 'gpt-6-luna', tier: 'default' });
    expect(data).not.toHaveProperty('apiKey');
  }, 20000);
});
