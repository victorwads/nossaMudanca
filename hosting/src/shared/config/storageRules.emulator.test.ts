import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectFirestoreEmulator,
  doc,
  getFirestore,
  serverTimestamp,
  setDoc,
  terminate,
} from 'firebase/firestore';
import {
  connectStorageEmulator,
  deleteObject,
  getBytes,
  getDownloadURL,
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

async function writeMembership(members: string[]) {
  const [host, port] = firestore?.split(':') ?? [];
  if (!host || !port) throw new Error('Set FIRESTORE_EMULATOR_HOST');
  const app = initializeApp({ projectId }, crypto.randomUUID());
  const db = getFirestore(app);
  connectFirestoreEmulator(db, host, +port, { mockUserToken: { user_id: owner } });
  try {
    await setDoc(doc(db, 'moves', move), {
      members,
      createdBy: owner,
      syncedAt: serverTimestamp(),
    });
  } finally {
    await terminate(db);
    await deleteApp(app);
  }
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
    await writeMembership([owner, member]);
    ownerStorage = client(owner);
    for (const { path, type } of objects) {
      await uploadBytes(ref(ownerStorage, path), payload, { contentType: type });
    }
  }, 30_000);
  afterAll(async () => {
    const authorized = ownerStorage;
    if (authorized)
      await Promise.allSettled(objects.map(({ path }) => deleteObject(ref(authorized, path))));
    await Promise.all(apps.map(deleteApp));
  }, 30_000);
  it('reads box photos, item photos, and audio as a member, but not as a non-member or guest', async () => {
    const allowed = client(member);
    const denied = [client(outsider), client()];
    for (const { path } of objects) {
      expect(new Uint8Array(await getBytes(ref(allowed, path), 100 * 1024 * 1024))).toEqual(
        payload,
      );
      const url = await getDownloadURL(ref(allowed, path));
      expect(new URL(url).searchParams.get('token')).toBeTruthy();
      expect(new Uint8Array(await (await fetch(url)).arrayBuffer())).toEqual(payload);
      for (const unauthorized of denied) {
        await expect(getDownloadURL(ref(unauthorized, path))).rejects.toMatchObject({
          code: 'storage/unauthorized',
        });
        await expect(getBytes(ref(unauthorized, path))).rejects.toMatchObject({
          code: 'storage/unauthorized',
        });
      }
    }
  });
  it('denies the same member after revocation in Firestore', async () => {
    await writeMembership([owner]);
    const revoked = client(member);
    for (const { path } of objects) {
      await expect(getDownloadURL(ref(revoked, path))).rejects.toMatchObject({
        code: 'storage/unauthorized',
      });
      await expect(getBytes(ref(revoked, path))).rejects.toMatchObject({
        code: 'storage/unauthorized',
      });
    }
  });
});
