import { toBox } from '@nossa-mudanca/app-tools';
import { syncStamp } from '@/shared/config/firestoreLocalFirst';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectFirestoreEmulator,
  doc,
  getDocFromServer,
  getFirestore,
  setDoc,
  terminate,
  Timestamp,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { describe, expect, it } from 'vitest';
import { createFirestoreBoxRepository } from './firestoreBoxRepository';

const host = process.env.FIRESTORE_EMULATOR_HOST;

describe.skipIf(!host)('estado da etiqueta (emulador)', () => {
  it('marca, atualiza o horário e desmarca sem alterar o fechamento', async () => {
    const [name, port] = host?.split(':') ?? [];
    if (!name || !port) throw new Error('Expected emulator host');
    const uid = crypto.randomUUID();
    const app = initializeApp(
      { projectId: 'nossamudanca', storageBucket: 'nossamudanca.appspot.com' },
      uid,
    );
    const db = getFirestore(app);
    connectFirestoreEmulator(db, name, Number(port), { mockUserToken: { user_id: uid } });
    const move = doc(db, 'moves', uid);
    const code = 'CX-001';
    const ref = doc(move, 'boxes', code);
    const closed = { at: '2026-12-01T00:00:00.000Z', by: uid };
    const repository = createFirestoreBoxRepository(db, getStorage(app), uid, uid);
    try {
      await setDoc(move, { name: 'Label test', members: [uid], createdBy: uid, ...syncStamp() });
      await setDoc(ref, { code, closed, ...syncStamp() });
      const read = async () => (await getDocFromServer(ref)).data();
      expect(toBox(await read())).toMatchObject({ labeled: false, labeledAt: null });
      for (const at of ['2026-12-02T00:00:00.000Z', '2026-12-03T00:00:00.000Z']) {
        await repository.setLabel({ code, contributors: [uid] }, at);
        const data = await read();
        expect(data).toMatchObject({ closed, labeledBy: uid });
        expect(data?.syncedAt).toBeInstanceOf(Timestamp);
        expect(toBox(data)).toMatchObject({ labeled: true, labeledAt: at });
      }
      await repository.setLabel({ code, contributors: [uid] }, null);
      const data = await read();
      expect(data).toMatchObject({ closed });
      expect(data).not.toHaveProperty('labeledAt');
      expect(data).not.toHaveProperty('labeledBy');
      expect(toBox(data)).toMatchObject({ labeled: false, labeledAt: null });
    } finally {
      await terminate(db);
      await deleteApp(app);
    }
  });
});
