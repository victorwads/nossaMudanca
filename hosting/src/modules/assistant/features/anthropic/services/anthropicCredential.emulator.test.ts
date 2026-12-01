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
import { anthropicAccountService } from './anthropicAccountService';

const emulator = process.env.FIRESTORE_EMULATOR_HOST;
const fixture = `anthropic_credential_${crypto.randomUUID()}`;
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

describe.skipIf(!emulator)('private Anthropic credential rules (emulator)', () => {
  afterAll(async () => {
    await Promise.all(sessions.map((close) => close()));
  });
  const credential = (extra: Record<string, unknown> = {}) => ({
    apiKey: 'sk-ant-test-fixture',
    deleted: false,
    updatedAt: serverTimestamp(),
    ...syncStamp(),
    ...extra,
  });

  it('stores key and model privately, validates the shape and hides it from other accounts', async () => {
    const db = database(owner);
    const ref = doc(db, 'users', owner, 'private', 'anthropic');
    const service = anthropicAccountService(db, owner);
    await service.save({ apiKey: 'sk-ant-test-fixture' });
    await service.save({ apiKey: 'sk-ant-test-fixture', model: 'claude-haiku-5-5' });
    await service.setModel('claude-sonnet-5-5');
    expect((await getDoc(ref)).data()).toMatchObject({
      apiKey: 'sk-ant-test-fixture',
      model: 'claude-sonnet-5-5',
      deleted: false,
    });
    await expect(setDoc(ref, credential({ tier: 'flex' }))).rejects.toMatchObject(denied);
    await expect(setDoc(ref, credential({ model: '' }))).rejects.toMatchObject(denied);
    await expect(setDoc(ref, credential({ model: 'x'.repeat(101) }))).rejects.toMatchObject(denied);
    await expect(setDoc(ref, credential({ apiKey: 7 }))).rejects.toMatchObject(denied);
    const foreign = database(other);
    await expect(
      getDoc(doc(foreign, 'users', owner, 'private', 'anthropic')),
    ).rejects.toMatchObject(denied);
    await expect(
      anthropicAccountService(foreign, owner).save({ apiKey: 'sk-ant-forged' }),
    ).rejects.toMatchObject(denied);
  }, 20000);

  it('removes the secret but keeps the chosen model', async () => {
    const db = database(owner);
    await anthropicAccountService(db, owner).remove('claude-haiku-5-5');
    const data = (await getDoc(doc(db, 'users', owner, 'private', 'anthropic'))).data();
    expect(data).toMatchObject({ deleted: true, model: 'claude-haiku-5-5' });
    expect(data).not.toHaveProperty('apiKey');
  }, 20000);
});
