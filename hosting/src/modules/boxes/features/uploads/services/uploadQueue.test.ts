import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { UploadFailure, type StoredUpload } from '../models/upload';
import { UploadQueue, type UploadInput, type UploadPerformer } from './uploadQueue';
import {
  createIndexedDbUploadStore,
  createMemoryUploadStore,
  type UploadStore,
} from './uploadStore';

interface Call {
  upload: StoredUpload;
  progress: (fraction: number) => void;
  signal: AbortSignal;
  resolve: () => void;
  reject: (error: unknown) => void;
}

/** Performer controlado pelo teste: cada chamada fica pendente até resolver/rejeitar. */
function controlledPerformer() {
  const calls: Call[] = [];
  const perform: UploadPerformer = (upload, progress, signal) =>
    new Promise<void>((resolve, reject) => {
      calls.push({ upload, progress, signal, resolve, reject });
    });
  return { calls, perform };
}

const flush = async () => {
  for (let i = 0; i < 20; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
};

let counter = 0;
function photo(overrides: Partial<UploadInput> = {}): UploadInput {
  counter += 1;
  return {
    kind: 'photo',
    moveId: 'm1',
    boxCode: 'CX-001',
    blob: new Blob([`foto-${counter}`], { type: 'image/jpeg' }),
    contentType: 'image/jpeg',
    fileName: 'IMG.JPG',
    uploadedBy: 'u1',
    ...overrides,
  };
}

function makeQueue(
  store: UploadStore,
  perform: UploadPerformer,
  extra: { online?: () => boolean } = {},
) {
  const timers: { run: () => void; ms: number }[] = [];
  let id = 0;
  const queue = new UploadQueue({
    store,
    perform,
    createId: () => `id${String((id += 1))}`,
    now: () => `2025-01-01T00:00:${String(id).padStart(2, '0')}.000Z`,
    setTimer: (run, ms) => {
      const timer = { run, ms };
      timers.push(timer);
      return timer;
    },
    clearTimer: (timer) => {
      timers.splice(timers.indexOf(timer as (typeof timers)[number]), 1);
    },
    createPreviewUrl: () => 'blob:preview',
    revokePreviewUrl: () => undefined,
    isOnline: extra.online ?? (() => true),
  });
  queue.setUser('u1');
  return { queue, timers };
}

describe('UploadQueue', () => {
  it('persiste antes de qualquer rede e não bloqueia novas entradas', async () => {
    const store = createMemoryUploadStore();
    const { calls, perform } = controlledPerformer();
    const { queue } = makeQueue(store, perform);
    const first = queue.enqueue(photo());
    // Entra na fila na hora, ainda sendo salvo.
    expect(queue.getEntries().map((e) => e.state)).toEqual(['saving']);
    expect(calls).toHaveLength(0);
    void queue.enqueue(photo());
    await first;
    await flush();
    expect((await store.list()).map((u) => u.id)).toEqual(['id1', 'id2']);
    expect(calls.map((c) => c.upload.id)).toEqual(['id1', 'id2']);
    expect(calls[0]!.upload.storagePath).toBe('moves/m1/boxes/CX-001/photos/id1.jpg');
  });

  it('envia no máximo 3 ao mesmo tempo e só remove do aparelho após concluir', async () => {
    const store = createMemoryUploadStore();
    const { calls, perform } = controlledPerformer();
    const { queue } = makeQueue(store, perform);
    const completed: string[] = [];
    queue.onCompleted((job) => completed.push(job.id));
    for (let i = 0; i < 5; i += 1) void queue.enqueue(photo());
    await flush();
    expect(calls).toHaveLength(3);
    expect(queue.getEntries().filter((e) => e.state === 'uploading')).toHaveLength(3);
    calls[0]!.progress(0.5);
    expect(queue.getEntries()[0]!.progress).toBe(0.5);
    calls[0]!.resolve();
    await flush();
    expect(completed).toEqual(['id1']);
    expect((await store.list()).map((u) => u.id)).toEqual(['id2', 'id3', 'id4', 'id5']);
    expect(calls).toHaveLength(4);
    for (const call of calls.slice(1)) call.resolve();
    await flush();
    calls[4]!.resolve();
    await flush();
    expect(completed).toHaveLength(5);
    expect(await store.list()).toEqual([]);
    expect(queue.getEntries()).toEqual([]);
  });

  it('tenta de novo com backoff e mostra erro após o limite; retry manual volta à fila', async () => {
    const { calls, perform } = controlledPerformer();
    const store = createMemoryUploadStore();
    const { queue, timers } = makeQueue(store, perform);
    void queue.enqueue(photo());
    await flush();
    const delays: number[] = [];
    for (let attempt = 1; attempt <= 6; attempt += 1) {
      calls.at(-1)!.reject(new Error('offline'));
      await flush();
      if (attempt < 6) {
        expect(queue.getEntries()[0]!.state).toBe('queued');
        const timer = timers.shift()!;
        delays.push(timer.ms);
        timer.run();
        await flush();
      }
    }
    expect(delays).toEqual([1000, 2000, 4000, 8000, 16000]);
    expect(queue.getEntries()[0]!.state).toBe('error');
    expect(queue.getEntries()[0]!.job.lastError).toBe('failed');
    // Continua salvo no aparelho com o erro.
    expect((await store.list())[0]!.lastError).toBe('failed');
    queue.retry('id1');
    await flush();
    expect(calls).toHaveLength(7);
    calls[6]!.resolve();
    await flush();
    expect(await store.list()).toEqual([]);
  });

  it('erro permanente (caixa removida) para na hora', async () => {
    const { calls, perform } = controlledPerformer();
    const { queue, timers } = makeQueue(createMemoryUploadStore(), perform);
    void queue.enqueue(photo());
    await flush();
    calls[0]!.reject(new UploadFailure('gone'));
    await flush();
    expect(timers).toHaveLength(0);
    expect(queue.getEntries()[0]!.state).toBe('error');
    expect(queue.getEntries()[0]!.job.lastError).toBe('gone');
  });

  it('offline: espera o evento online para enviar', async () => {
    let online = false;
    const { calls, perform } = controlledPerformer();
    const { queue } = makeQueue(createMemoryUploadStore(), perform, { online: () => online });
    void queue.enqueue(photo());
    await flush();
    expect(calls).toHaveLength(0);
    expect(queue.getEntries()[0]!.state).toBe('queued');
    online = true;
    queue.retryAll();
    await flush();
    expect(calls).toHaveLength(1);
  });

  it('só processa os envios do usuário logado', async () => {
    const { calls, perform } = controlledPerformer();
    const { queue } = makeQueue(createMemoryUploadStore(), perform);
    queue.setUser(null);
    void queue.enqueue(photo());
    await flush();
    expect(calls).toHaveLength(0);
    queue.setUser('u1');
    await flush();
    expect(calls).toHaveLength(1);
  });

  it('descartar cancela o envio e apaga do aparelho', async () => {
    const store = createMemoryUploadStore();
    const { calls, perform } = controlledPerformer();
    const { queue } = makeQueue(store, perform);
    void queue.enqueue(photo());
    await flush();
    await queue.discard('id1');
    expect(calls[0]!.signal.aborted).toBe(true);
    expect(queue.getEntries()).toEqual([]);
    expect(await store.list()).toEqual([]);
  });

  it('beforeunload: sem IndexedDB os envios contam como não salvos', async () => {
    const { perform } = controlledPerformer();
    const { queue } = makeQueue(createMemoryUploadStore(), perform);
    void queue.enqueue(photo());
    expect(queue.hasUnsaved()).toBe(true);
    const durable = makeQueue(createIndexedDbUploadStore(new IDBFactory()), perform).queue;
    const pending = durable.enqueue(photo());
    expect(durable.hasUnsaved()).toBe(true);
    await pending;
    expect(durable.hasUnsaved()).toBe(false);
  });

  it('retoma do IndexedDB ao reabrir o app, com os mesmos IDs (idempotente)', async () => {
    const factory = new IDBFactory();
    const first = controlledPerformer();
    const before = makeQueue(createIndexedDbUploadStore(factory), first.perform).queue;
    await before.enqueue(photo({ itemId: 'it1' }));
    await before.enqueue({
      kind: 'audio',
      moveId: 'm1',
      boxCode: 'CX-002',
      blob: new Blob(['som'], { type: 'audio/webm;codecs=opus' }),
      contentType: 'audio/webm;codecs=opus',
      durationMs: 1234.4,
      uploadedBy: 'u1',
    });
    await flush();
    // Upload chegou ao Storage mas a página fechou antes de confirmar.
    expect(first.calls).toHaveLength(2);
    before.dispose();

    const second = controlledPerformer();
    const after = makeQueue(createIndexedDbUploadStore(factory), second.perform).queue;
    await after.start();
    await flush();
    expect(second.calls.map((c) => c.upload.id)).toEqual(['id1', 'id2']);
    expect(second.calls.map((c) => c.upload.storagePath)).toEqual([
      'moves/m1/boxes/CX-001/items/it1/photos/id1.jpg',
      'moves/m1/boxes/CX-002/audios/id2.webm',
    ]);
    const audio = second.calls[1]!.upload;
    expect(audio).toMatchObject({ contentType: 'audio/webm', durationMs: 1234, sizeBytes: 3 });
    expect(await audio.blob.text()).toBe('som');
    for (const call of second.calls) call.resolve();
    await flush();
    expect(await createIndexedDbUploadStore(factory).list()).toEqual([]);
  });
});
