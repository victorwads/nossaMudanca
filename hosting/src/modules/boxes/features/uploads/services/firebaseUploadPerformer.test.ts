import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Firestore } from 'firebase/firestore';
import type { FirebaseStorage } from 'firebase/storage';
import { UploadFailure, type StoredUpload } from '../models/upload';

vi.mock('@/shared/media/firebaseMedia', () => ({
  MEDIA_UPLOAD_CACHE_CONTROL: 'private, no-store',
  createFirebaseMedia: () => ({
    uploaded: (_path: string, generation: string) =>
      Promise.resolve({
        downloadUrl: 'tokenized',
        storageGeneration: generation,
      }),
    seed: () => Promise.resolve(),
  }),
}));

/** Firestore em memória: caminho → dados. */
const docs = new Map<string, Record<string, unknown>>();
const uploads: { path: string; metadata: unknown }[] = [];

vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...segments: string[]) => ({ path: segments.join('/') }),
  increment: (n: number) => ({ increment: n }),
  arrayUnion: (...values: string[]) => ({ arrayUnion: values }),
  serverTimestamp: () => 'SERVER_TS',
  runTransaction: async (_db: unknown, run: (tx: unknown) => Promise<unknown>) => {
    const writes: (() => void)[] = [];
    const tx = {
      get: (ref: { path: string }) =>
        Promise.resolve({ exists: () => docs.has(ref.path), data: () => docs.get(ref.path) }),
      set: (ref: { path: string }, data: Record<string, unknown>) => {
        writes.push(() => docs.set(ref.path, data));
      },
      update: (ref: { path: string }, data: Record<string, unknown>) => {
        writes.push(() => {
          const current = { ...(docs.get(ref.path) ?? {}) };
          for (const [key, value] of Object.entries(data)) {
            const inc = (value as { increment?: number } | null)?.increment;
            current[key] = inc === undefined ? value : Number(current[key] ?? 0) + inc;
          }
          docs.set(ref.path, current);
        });
      },
    };
    const result = await run(tx);
    for (const write of writes) write();
    return result;
  },
}));

vi.mock('firebase/storage', () => ({
  ref: (_storage: unknown, path: string) => ({ path }),
  uploadBytesResumable: (fileRef: { path: string }, _blob: Blob, metadata: unknown) => ({
    snapshot: { metadata: { generation: '123' } },
    cancel: () => undefined,
    on: (
      _event: string,
      progress: (s: { bytesTransferred: number; totalBytes: number }) => void,
      _error: (e: unknown) => void,
      complete: () => void,
    ) => {
      uploads.push({ path: fileRef.path, metadata });
      progress({ bytesTransferred: 5, totalBytes: 10 });
      complete();
    },
  }),
}));

const { createFirebaseUploadPerformer } = await import('./firebaseUploadPerformer');
const perform = createFirebaseUploadPerformer(
  null as unknown as Firestore,
  null as unknown as FirebaseStorage,
  () => '2025-01-02T00:00:00.000Z',
);

function job(overrides: Partial<StoredUpload> = {}): StoredUpload {
  return {
    id: 'a1',
    kind: 'audio',
    moveId: 'm1',
    boxCode: 'CX-001',
    contentType: 'audio/webm',
    storagePath: 'moves/m1/boxes/CX-001/audios/a1.webm',
    sizeBytes: 3,
    durationMs: 900,
    uploadedBy: 'u1',
    createdAt: '2025-01-01T00:00:00.000Z',
    attempts: 0,
    lastError: null,
    blob: new Blob(['som']),
    ...overrides,
  };
}

const signal = new AbortController().signal;

describe('createFirebaseUploadPerformer', () => {
  beforeEach(() => {
    docs.clear();
    uploads.length = 0;
    docs.set('moves/m1/boxes/CX-001', { audioCount: 0, photoCount: 0 });
    docs.set('moves/m1/boxes/CX-001/items/it1', { photoCount: 0 });
  });

  it('envia com cacheControl, cria o documento e marca a revisão da IA', async () => {
    const progress: number[] = [];
    await perform(job(), (f) => progress.push(f), signal);
    expect(progress).toEqual([0.5]);
    expect(uploads[0]).toEqual({
      path: 'moves/m1/boxes/CX-001/audios/a1.webm',
      metadata: { contentType: 'audio/webm', cacheControl: 'private, no-store' },
    });
    expect(docs.get('moves/m1/boxes/CX-001/audios/a1')).toEqual({
      storagePath: 'moves/m1/boxes/CX-001/audios/a1.webm',
      contentType: 'audio/webm',
      sizeBytes: 3,
      durationMs: 900,
      transcript: null,
      uploadedBy: 'u1',
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-02T00:00:00.000Z',
      syncedAt: 'SERVER_TS',
      downloadUrl: 'tokenized',
      storageGeneration: '123',
    });
    expect(docs.get('moves/m1/boxes/CX-001')).toEqual({
      audioCount: 1,
      photoCount: 0,
      updatedAt: '2025-01-02T00:00:00.000Z',
      updatedBy: 'u1',
      contributors: { arrayUnion: ['u1'] },
      syncedAt: 'SERVER_TS',
      'aiReview.status': 'pending',
      'aiReview.contentChangedAt': 'SERVER_TS',
    });
  });

  it('é idempotente: repetir o mesmo envio não duplica documento nem contador', async () => {
    const photo = job({
      id: 'p1',
      kind: 'photo',
      itemId: 'it1',
      contentType: 'image/jpeg',
      storagePath: 'moves/m1/boxes/CX-001/items/it1/photos/p1.jpg',
    });
    await perform(photo, () => undefined, signal);
    await perform(photo, () => undefined, signal);
    expect(uploads).toHaveLength(1);
    expect(docs.get('moves/m1/boxes/CX-001/items/it1')).toEqual({
      photoCount: 1,
      updatedAt: '2025-01-02T00:00:00.000Z',
      syncedAt: 'SERVER_TS',
    });
    expect(docs.get('moves/m1/boxes/CX-001/items/it1/photos/p1')).toMatchObject({
      description: null,
      sizeBytes: 3,
    });
    expect(docs.get('moves/m1/boxes/CX-001')).toMatchObject({ photoCount: 0 });
  });

  it('caixa removida vira erro permanente', async () => {
    docs.delete('moves/m1/boxes/CX-001');
    const error: unknown = await perform(job(), () => undefined, signal).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UploadFailure);
    expect((error as UploadFailure).reason).toBe('gone');
  });
});
