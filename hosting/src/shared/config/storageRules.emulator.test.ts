import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectStorageEmulator,
  deleteObject,
  getBytes,
  getStorage,
  ref,
  uploadBytes,
} from 'firebase/storage';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const projectId = 'nossamudanca';
const firestore = process.env.FIRESTORE_EMULATOR_HOST;
const storage = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
const move = `test-storage-rules-${crypto.randomUUID()}`;
const member = `${move}-member`;
const owner = `${move}-owner`;
const outsider = `${move}-outsider`;
const objects = [
  { path: `moves/${move}/boxes/CX-026/photos/test.jpg`, type: 'image/jpeg' },
  { path: `moves/${move}/boxes/CX-026/items/item/photos/test.jpg`, type: 'image/jpeg' },
  { path: `moves/${move}/boxes/CX-026/audios/test.webm`, type: 'audio/webm' },
];
const payload = Uint8Array.of(115, 116, 111, 114, 97, 103, 101);

function moveDocument(method: 'PATCH' | 'DELETE', members: string[] = []) {
  return fetch(
    `http://${firestore}/v1/projects/${projectId}/databases/(default)/documents/moves/${move}`,
    {
      method,
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      ...(method === 'PATCH'
        ? {
            body: JSON.stringify({
              fields: {
                members: { arrayValue: { values: members.map((uid) => ({ stringValue: uid })) } },
                createdBy: { stringValue: owner },
              },
            }),
          }
        : {}),
    },
  );
}

describe.skipIf(!firestore || !storage)('media download authorization (emulator)', () => {
  const apps: ReturnType<typeof initializeApp>[] = [];
  function client(uid?: string) {
    const [host, port] = storage?.split(':') ?? [];
    if (!host || !port) throw new Error('Set FIREBASE_STORAGE_EMULATOR_HOST');
    const app = initializeApp(
      { projectId, storageBucket: `${projectId}.firebasestorage.app` },
      crypto.randomUUID(),
    );
    apps.push(app);
    const client = getStorage(app);
    connectStorageEmulator(client, host, +port, uid ? { mockUserToken: { user_id: uid } } : {});
    return client;
  }
  let ownerStorage: ReturnType<typeof client> | undefined;
  beforeAll(async () => {
    expect((await moveDocument('PATCH', [owner, member])).ok).toBe(true);
    ownerStorage = client(owner);
    for (const { path, type } of objects) {
      await uploadBytes(ref(ownerStorage, path), payload, { contentType: type });
    }
  });
  afterAll(async () => {
    const authorized = ownerStorage;
    if (authorized)
      await Promise.allSettled(objects.map(({ path }) => deleteObject(ref(authorized, path))));
    await moveDocument('DELETE');
    await Promise.all(apps.map(deleteApp));
  });
  it('reads box photos, item photos, and audio as a member, but not as a non-member or guest', async () => {
    const allowed = client(member);
    const denied = [client(outsider), client()];
    for (const { path } of objects) {
      expect(new Uint8Array(await getBytes(ref(allowed, path), 100 * 1024 * 1024))).toEqual(
        payload,
      );
      for (const unauthorized of denied) {
        await expect(getBytes(ref(unauthorized, path))).rejects.toMatchObject({
          code: 'storage/unauthorized',
        });
      }
    }
  });
  it('denies the same member after revocation in Firestore', async () => {
    expect((await moveDocument('PATCH', [owner])).ok).toBe(true);
    const revoked = client(member);
    for (const { path } of objects) {
      await expect(getBytes(ref(revoked, path))).rejects.toMatchObject({
        code: 'storage/unauthorized',
      });
    }
  });
});
