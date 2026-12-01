import { syncStamp } from '@/shared/config/firestoreLocalFirst';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectFirestoreEmulator,
  doc,
  getDocFromCache,
  getFirestore,
  terminate,
  writeBatch,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { describe, expect, it } from 'vitest';
import { createFirestorePhotoRepository } from '../../photos/services/firestorePhotoRepository';
import { createFirestoreAudioRepository } from '../../audios/services/firestoreAudioRepository';
import { watchBoxMediaStatus } from './boxMediaStatusService';
import type { BoxMediaStatus } from '../models/boxMediaStatus';

const host = process.env.FIRESTORE_EMULATOR_HOST;
describe.skipIf(!host)('box media processing (emulator)', () => {
  it('updates the local status after clearing photo, OCR and transcript fields independently', async () => {
    const [name, port] = host?.split(':') ?? [];
    if (!name || !port) throw new Error('Expected emulator host');
    const uid = crypto.randomUUID();
    const app = initializeApp(
      { projectId: 'nossamudanca', storageBucket: 'nossamudanca.firebasestorage.app' },
      uid,
    );
    const db = getFirestore(app);
    connectFirestoreEmulator(db, name, Number(port), { mockUserToken: { user_id: uid } });
    const move = doc(db, 'moves', uid);
    const boxCode = 'CX-001';
    const box = doc(move, 'boxes', boxCode);
    const item = doc(box, 'items', 'item');
    const photo = doc(item, 'photos', 'photo');
    const audio = doc(box, 'audios', 'audio');
    const photoRepo = createFirestorePhotoRepository(db, getStorage(app), uid, uid);
    const audioRepo = createFirestoreAudioRepository(db, getStorage(app), uid, uid);
    const source = { via: 'mcp', model: 'mcp', at: '2026-12-01' };
    let status: BoxMediaStatus = null;
    let stop: (() => void) | undefined;
    try {
      const initial = writeBatch(db);
      initial.set(move, { name: 'Media test', members: [uid], createdBy: uid, ...syncStamp() });
      await initial.commit();
      const batch = writeBatch(db);
      batch.set(box, { name: 'Test', aiReview: { status: 'pending' }, ...syncStamp() });
      batch.set(item, { photoCount: 1, ...syncStamp() });
      batch.set(photo, {
        description: 'Dish',
        describedSource: source,
        extractedText: '',
        extractedSource: source,
        storagePath: 'original.jpg',
        ...syncStamp(),
      });
      batch.set(audio, {
        transcript: '',
        transcribedBy: 'ai',
        transcribedSource: source,
        storagePath: 'original.webm',
        ...syncStamp(),
      });
      await batch.commit();
      stop = watchBoxMediaStatus(db, uid, boxCode, (next) => {
        status = next;
      });
      await expect.poll(() => status).toBe('processed');
      await photoRepo.clearText({ boxCode, itemId: 'item' }, photo.id, 'description');
      await expect.poll(() => status).toBe('processing');
      let fields = (await getDocFromCache(photo)).data();
      expect(fields).toMatchObject({
        extractedText: '',
        extractedSource: source,
        storagePath: 'original.jpg',
      });
      expect(fields?.description).toBeUndefined();
      expect(fields?.describedSource).toBeUndefined();
      await photoRepo.clearText({ boxCode, itemId: 'item' }, photo.id, 'extractedText');
      fields = (await getDocFromCache(photo)).data();
      expect(fields?.extractedText).toBeUndefined();
      expect(fields?.extractedSource).toBeUndefined();
      expect(typeof (fields as { reprocessId?: unknown } | undefined)?.reprocessId).toBe('string');
      await audioRepo.clearTranscript(boxCode, audio.id);
      const audioFields = (await getDocFromCache(audio)).data();
      expect(audioFields?.storagePath).toBe('original.webm');
      expect(audioFields?.transcript).toBeUndefined();
      expect(audioFields?.transcribedSource).toBeUndefined();
    } finally {
      stop?.();
      await terminate(db);
      await deleteApp(app);
    }
  }, 20_000);
});
