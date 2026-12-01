import { syncStamp } from '@/shared/config/firestoreLocalFirst';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectFirestoreEmulator,
  doc,
  getDocFromServer,
  getFirestore,
  setDoc,
  terminate,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { describe, expect, it } from 'vitest';
import { mediaResetCounts } from '../models/boxMediaReset';
import { watchBoxMediaStatus, type BoxMediaSnapshot } from './boxMediaStatusService';
import { resetBoxMediaTexts } from './boxMediaResetService';

const host = process.env.FIRESTORE_EMULATOR_HOST;
describe.skipIf(!host)('bulk reset of AI media text (emulator)', () => {
  it('clears only confirmed AI fields, including item photos and recorded empty results', async () => {
    const [name, port] = host?.split(':') ?? [];
    if (!name || !port) throw new Error('Expected emulator host');
    const uid = crypto.randomUUID();
    const app = initializeApp({ projectId: 'nossamudanca' }, uid);
    const db = getFirestore(app);
    connectFirestoreEmulator(db, name, Number(port), { mockUserToken: { user_id: uid } });
    const move = doc(db, 'moves', uid);
    const code = 'CX-001';
    const box = doc(move, 'boxes', code);
    const item = doc(box, 'items', 'item');
    const removedItem = doc(box, 'items', 'removed');
    const boxPhoto = doc(box, 'photos', 'box-photo');
    const itemPhoto = doc(item, 'photos', 'item-photo');
    const removedItemPhoto = doc(removedItem, 'photos', 'hidden-photo');
    const audio = doc(box, 'audios', 'audio');
    const changedAudio = doc(box, 'audios', 'changed');
    const manualAudio = doc(box, 'audios', 'manual');
    const source = { via: 'mcp', model: 'mcp', at: '2026-12-01' };
    const metadata = {
      storagePath: 'original',
      storageGeneration: '42',
      reprocessId: 'previous',
      ...syncStamp(),
    };
    const capture: { current?: BoxMediaSnapshot } = {};
    let stop: (() => void) | undefined;
    try {
      await setDoc(move, { name: 'Bulk reset', members: [uid], createdBy: uid, ...syncStamp() });
      const batch = writeBatch(db);
      batch.set(box, {
        aiReview: { status: 'validated' },
        photoCount: 1,
        audioCount: 3,
        ...syncStamp(),
      });
      batch.set(item, { photoCount: 1, ...syncStamp() });
      batch.set(removedItem, { photoCount: 1, deleted: true, ...syncStamp() });
      batch.set(boxPhoto, {
        ...metadata,
        description: 'Box photo',
        describedBy: 'ai',
        extractedText: '',
        extractedSource: source,
      });
      batch.set(itemPhoto, {
        ...metadata,
        description: 'Manual note',
        describedBy: 'user',
        extractedText: 'OCR',
        extractedBy: 'ai',
        extractedAt: source.at,
      });
      batch.set(removedItemPhoto, { ...metadata, description: 'Hidden', describedBy: 'ai' });
      batch.set(audio, {
        ...metadata,
        transcript: '',
        transcribedBy: 'ai',
        transcribedSource: source,
      });
      batch.set(changedAudio, { ...metadata, transcript: 'AI note', transcribedBy: 'ai' });
      batch.set(manualAudio, { ...metadata, transcript: 'No provenance' });
      await batch.commit();
      stop = watchBoxMediaStatus(db, uid, code, (_status, inventory) => {
        if (inventory) capture.current = inventory;
      });
      const expected = { description: 1, extractedText: 2, transcript: 2 };
      await expect
        .poll(() => mediaResetCounts(capture.current?.resetEntries ?? []))
        .toEqual(expected);
      const confirmed = capture.current?.resetEntries ?? [];
      await updateDoc(changedAudio, {
        transcript: 'Changed to manual',
        transcribedBy: 'user',
        ...syncStamp(),
      });
      expect(await resetBoxMediaTexts(db, uid, code, uid, confirmed)).toEqual({
        cleared: 4,
        failed: false,
      });
      const snapshots = await Promise.all(
        [boxPhoto, itemPhoto, audio, changedAudio, removedItemPhoto, manualAudio, box].map(
          getDocFromServer,
        ),
      );
      const data = snapshots.map((row) => row.data());
      for (const result of data.slice(0, 3)) {
        expect(result).toMatchObject({ storagePath: 'original', storageGeneration: '42' });
        expect(result?.reprocessId).not.toBe('previous');
      }
      expect(data[0]?.description).toBeUndefined();
      expect(data[0]?.describedBy).toBeUndefined();
      expect(data[0]?.extractedSource).toBeUndefined();
      expect(data[1]).toMatchObject({ description: 'Manual note', describedBy: 'user' });
      expect(data[1]?.extractedText).toBeUndefined();
      expect(data[1]?.extractedAt).toBeUndefined();
      expect(data[2]?.transcript).toBeUndefined();
      expect(data[2]?.transcribedSource).toBeUndefined();
      expect(data[3]?.transcript).toBe('Changed to manual');
      expect(data[4]?.description).toBe('Hidden');
      expect(data[5]?.transcript).toBe('No provenance');
      expect(data[6]).toMatchObject({
        aiReview: { status: 'pending' },
        photoCount: 1,
        audioCount: 3,
      });
    } finally {
      stop?.();
      await terminate(db);
      await deleteApp(app);
    }
  }, 20_000);
});
