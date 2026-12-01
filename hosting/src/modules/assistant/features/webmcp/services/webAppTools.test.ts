/**
 * Adaptador web contra os emuladores (docker compose: Firestore 2303, Storage 2304), com as rules
 * reais e tokens simulados por usuário. Pulado quando FIRESTORE_EMULATOR_HOST não está definido.
 */
import {
  AppToolError,
  EMBEDDING_MODEL,
  type AppToolErrorCode,
  type ToolContext,
} from '@nossa-mudanca/app-tools';
import { syncStamp } from '@/shared/config/firestoreLocalFirst';
import { registerQueryEmbedder } from '../../embeddings/services/activeQueryEmbedding';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  setDoc,
  terminate,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import { connectStorageEmulator, getStorage } from 'firebase/storage';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createWebAppTools } from './webAppTools';
import { createStorageMediaFiles, type WebMediaFiles } from './webMediaFiles';

const env =
  (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const firestoreHost = env.FIRESTORE_EMULATOR_HOST;
const storageHost = env.FIREBASE_STORAGE_EMULATOR_HOST ?? '127.0.0.1:2304';

const split = (value: string) => {
  const [host = '127.0.0.1', port = '0'] = value.split(':');
  return { host, port: Number(port) };
};

// PNG 1x1.
const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

interface Client {
  app: FirebaseApp;
  db: Firestore;
  files: WebMediaFiles;
  port: ReturnType<typeof createWebAppTools>;
}

function client(uid: string): Client {
  const app = initializeApp(
    {
      projectId: 'nossamudanca',
      apiKey: 'test',
      storageBucket: 'nossamudanca.firebasestorage.app',
    },
    `web-${uid}-${crypto.randomUUID()}`,
  );
  const db = getFirestore(app);
  const fs = split(firestoreHost ?? '');
  connectFirestoreEmulator(db, fs.host, fs.port, { mockUserToken: { user_id: uid } });
  const storage = getStorage(app);
  const st = split(storageHost);
  connectStorageEmulator(storage, st.host, st.port, { mockUserToken: { user_id: uid } });
  const files = createStorageMediaFiles(storage, db, {
    origin: `http://${storageHost}`,
    currentUid: () => uid,
  });
  return { app, db, files, port: createWebAppTools({ db, files }) };
}

const rejectsWith = (promise: Promise<unknown>, code: AppToolErrorCode) =>
  expect(promise).rejects.toSatisfy(
    (error) => error instanceof AppToolError && error.code === code,
  );

describe.skipIf(!firestoreHost)('createWebAppTools (emuladores)', () => {
  const alice: ToolContext = { uid: `web-alice-${crypto.randomUUID()}`, name: 'Alice' };
  const bob: ToolContext = { uid: `web-bob-${crypto.randomUUID()}` };
  let a: Client;
  let b: Client;
  let moveId = '';

  beforeAll(async () => {
    a = client(alice.uid);
    b = client(bob.uid);
    moveId = (await a.port.upsertMove(alice, { name: '  Casa   nova ' })).id;
  });

  afterAll(async () => {
    for (const c of [a, b]) {
      await terminate(c.db);
      await deleteApp(c.app);
    }
  });

  it('marca e desmarca etiqueta pelo mesmo patch do MCP', async () => {
    const box = await a.port.createBox(alice, { moveId, name: 'Keep', category: 'Kitchen' });
    const boxCode = box.code;
    const ref = doc(a.db, 'moves', moveId, 'boxes', boxCode);
    expect(
      await a.port.updateBox(alice, { moveId, boxCode, parentBoxCode: null, labeled: true }),
    ).toMatchObject({ name: 'Keep', category: 'Kitchen', labeled: true });
    expect((await getDoc(ref)).data()).toMatchObject({ labeledBy: alice.uid });
    expect(
      (await a.port.listBoxes(alice, { moveId })).boxes.find((entry) => entry.code === boxCode),
    ).toMatchObject({ labeled: true });
    expect(await a.port.updateBox(alice, { moveId, boxCode, labeled: false })).toMatchObject({
      labeled: false,
      labeledAt: null,
      category: 'Kitchen',
    });
    expect((await getDoc(ref)).data()).not.toHaveProperty('labeledBy');
  });

  it('cria mudança com o usuário como membro e lista só as dele', async () => {
    const move = (await a.port.listMoves(alice)).moves.find((item) => item.id === moveId);
    expect(move).toMatchObject({ name: 'Casa nova', members: [alice.uid], createdBy: alice.uid });
    expect(move?.memberProfiles[alice.uid]).toEqual({ name: 'Alice' });
    expect((await b.port.listMoves(bob)).moves.map((item) => item.id)).not.toContain(moveId);
  });

  it('quem não é membro (ou mudança inexistente) recebe not_found', async () => {
    const box = await a.port.createBox(alice, { moveId });
    const target = { moveId, boxCode: box.code };
    await rejectsWith(b.port.listBoxes(bob, { moveId }), 'not_found');
    await rejectsWith(b.port.getBox(bob, target), 'not_found');
    await rejectsWith(b.port.createBox(bob, { moveId }), 'not_found');
    await rejectsWith(b.port.upsertItem(bob, { ...target, name: 'x', quantity: 1 }), 'not_found');
    await rejectsWith(b.port.upsertMove(bob, { id: moveId, name: 'Invasão' }), 'not_found');
    await rejectsWith(b.port.getMove(bob, { moveId }), 'not_found');
    await rejectsWith(a.port.listBoxes(alice, { moveId: 'nao-existe' }), 'not_found');
    expect((await a.port.getBox(alice, target)).name).toBe('');
  });

  it('boxes_search usa o vetor do aparelho para a mudança autorizada e ignora itens apagados', async () => {
    const moveId = (await a.port.upsertMove(alice, { name: 'Busca semântica' })).id;
    const { code: boxCode } = await a.port.createBox(alice, { moveId });
    const item = await a.port.upsertItem(alice, {
      moveId,
      boxCode,
      name: 'Adaptador',
      quantity: 1,
    });
    const query = { moveId, query: 'periférico para monitor' };
    const path = `moves/${moveId}/boxes/${boxCode}/items/${item.id}`;
    const vector = Array.from({ length: EMBEDDING_MODEL.dims }, (_, i) => Number(i === 0));
    await setDoc(doc(a.db, 'moves', moveId, 'embeddings', 'indexed-item'), {
      path,
      text: 'Adaptador',
      entity: 'item',
      chunk: 0,
      model: EMBEDDING_MODEL.id,
      dims: EMBEDDING_MODEL.dims,
      vector,
      ...syncStamp(),
    });
    const unregister = registerQueryEmbedder(moveId, () => Promise.resolve(vector));
    try {
      await rejectsWith(b.port.searchBoxes(bob, query), 'not_found');
      expect(await a.port.searchBoxes(alice, query)).toMatchObject({
        mode: 'vector',
        hits: [{ boxCode, itemName: 'Adaptador', source: 'item', score: 1 }],
      });
      await a.port.removeItem(alice, { moveId, boxCode, itemId: item.id });
      expect(await a.port.searchBoxes(alice, query)).toEqual({
        mode: 'text',
        fallbackReason: 'no_index',
        hits: [],
      });
    } finally {
      unregister();
    }
  });

  it('gera CX-NNN em transação, pulando códigos já usados e sem colisão', async () => {
    const other = (await a.port.upsertMove(alice, { name: 'Sequência' })).id;
    expect((await a.port.createBox(alice, { moveId: other, name: 'Panelas' })).code).toBe('CX-001');
    await setDoc(doc(a.db, 'moves', other, 'boxes', 'CX-002'), {
      code: 'CX-002',
      sequence: 2,
      ...syncStamp(),
    });
    expect((await a.port.createBox(alice, { moveId: other })).code).toBe('CX-003');
    const codes = await Promise.all(
      Array.from({ length: 4 }, () => a.port.createBox(alice, { moveId: other })),
    );
    expect(new Set(codes.map((box) => box.code)).size).toBe(4);
    expect((await getDoc(doc(a.db, 'moves', other))).data()?.lastBoxSequence).toBe(7);
  });

  it('soma itens de mesmo nome e remove com exclusão lógica', async () => {
    const { code } = await a.port.createBox(alice, { moveId });
    const target = { moveId, boxCode: code };
    const first = await a.port.upsertItem(alice, { ...target, name: 'Pratos', quantity: 2 });
    const merged = await a.port.upsertItem(alice, { ...target, name: ' PRÁTOS ', quantity: 3 });
    expect(merged).toMatchObject({ id: first.id, quantity: 5 });
    const updated = await a.port.upsertItem(alice, {
      ...target,
      id: first.id,
      description: 'Fundos',
    });
    expect(updated).toMatchObject({ description: 'Fundos', updatedBy: alice.uid });
    expect((await a.port.getBox(alice, target)).itemCount).toBe(1);
    const removed = await a.port.removeItem(alice, { ...target, itemId: first.id });
    expect(removed.removed).toBe(true);
    const box = await a.port.getBox(alice, target);
    expect(box.items).toEqual([]);
    expect(box.itemCount).toBe(0);
    const raw = await getDoc(doc(a.db, 'moves', moveId, 'boxes', code, 'items', first.id));
    expect(raw.data()).toMatchObject({ deletedBy: alice.uid });
    await rejectsWith(
      a.port.upsertItem(alice, { ...target, id: first.id, quantity: 1 }),
      'not_found',
    );
  });

  it('valida a caixa mãe: própria caixa, ciclo e mãe inexistente', async () => {
    const outer = await a.port.createBox(alice, { moveId, name: 'Externa' });
    const inner = await a.port.createBox(alice, { moveId, name: 'Interna' });
    const edit = (boxCode: string, parentBoxCode: string | null) =>
      a.port.updateBox(alice, { moveId, boxCode, parentBoxCode });
    expect((await edit(inner.code, outer.code)).parentBoxCode).toBe(outer.code);
    await rejectsWith(edit(outer.code, outer.code), 'invalid_argument');
    await rejectsWith(edit(outer.code, inner.code), 'invalid_argument');
    await rejectsWith(edit(outer.code, 'CX-999'), 'not_found');
    const details = await a.port.getBox(alice, { moveId, boxCode: outer.code });
    expect(details.childBoxes).toEqual([{ code: inner.code, name: 'Interna' }]);
    expect((await edit(inner.code, null)).parentBoxCode).toBeNull();
    await updateDoc(doc(a.db, `moves/${moveId}/boxes/${inner.code}`), {
      deleted: true,
      deletedAt: new Date().toISOString(),
      deletedBy: alice.uid,
      ...syncStamp(),
    });
    expect((await a.port.listBoxes(alice, { moveId })).boxes.map((box) => box.code)).not.toContain(
      inner.code,
    );
  });

  it('envia foto ao Storage, marca a revisão pendente e valida com proteção de corrida', async () => {
    const { code } = await a.port.createBox(alice, { moveId, name: 'Fotos' });
    const target = { moveId, boxCode: code };
    const photo = await a.port.uploadPhoto(alice, {
      ...target,
      base64: PNG,
      contentType: 'image/png',
    });
    const raw = await getDoc(doc(a.db, photo.path));
    expect(raw.data()).toMatchObject({ sizeBytes: 70, uploadedBy: alice.uid, description: null });
    const image = await a.port.getMedia(alice, {
      type: 'photo',
      path: photo.path,
      includeContent: true,
    });
    expect(image).toMatchObject({
      type: 'photo',
      image: { data: PNG, mimeType: 'image/png' },
    });
    expect(typeof image.media.url).toBe('string');
    const listed = await a.port.listMedia(alice, {
      type: 'photo',
      onlyWithoutTranscript: false,
      ...target,
      onlyWithoutDescription: true,
    });
    expect(listed.photos.map((item) => item.path)).toEqual([photo.path]);
    expect(listed.photos[0]?.url).toContain('alt=media');
    const pending = await a.port.listPendingMedia(alice, { moveId });
    expect(pending.pending.find((item) => item.path === photo.path)?.missing).toEqual([
      'photo_description',
      'photo_text',
    ]);
    const described = await a.port.setMediaText(alice, {
      mediaType: 'photo',
      field: 'description',
      path: photo.path,
      text: 'Panelas',
    });
    expect(described).toMatchObject({
      description: 'Panelas',
      describedBy: 'ai',
      describedSource: { via: 'mcp', model: 'mcp' },
    });
    const preview = await a.port.resolveMedia(alice, photo.path);
    expect(preview.blob.size).toBeGreaterThan(0);
    expect(preview.text).toBe('Panelas');
    await rejectsWith(b.port.resolveMedia(bob, photo.path), 'not_found');
    const text = await a.port.setMediaText(alice, {
      mediaType: 'photo',
      field: 'extractedText',
      path: photo.path,
      text: '',
    });
    expect(text).toMatchObject({
      extractedText: '',
      extractedBy: 'ai',
      extractedSource: { via: 'mcp', model: 'mcp' },
    });

    const review = await a.port.listPendingReview(alice, target);
    const seen = review.boxes.find((box) => box.code === code)?.expectedContentChangedAt;
    expect(seen).toBeTruthy();
    const validated = await a.port.markReviewed(alice, {
      ...target,
      expectedContentChangedAt: seen ?? null,
      items: [{ name: 'Panela', quantity: 1 }],
    });
    expect(validated.aiReview).toMatchObject({ status: 'validated', validatedBy: 'ai' });
    await new Promise((resolve) => setTimeout(resolve, 5));
    await updateDoc(doc(a.db, photo.path), {
      deleted: true,
      deletedAt: new Date().toISOString(),
      deletedBy: alice.uid,
      ...syncStamp(),
    });
    await updateDoc(doc(a.db, 'moves', moveId, 'boxes', code), {
      photoCount: 0,
      'aiReview.status': 'pending',
      'aiReview.contentChangedAt': new Date().toISOString(),
      ...syncStamp(),
    });
    await rejectsWith(a.port.resolveMedia(alice, photo.path), 'not_found');
    await rejectsWith(
      a.port.markReviewed(alice, {
        ...target,
        expectedContentChangedAt: seen ?? null,
        items: [{ name: 'Panela', quantity: 1 }],
      }),
      'conflict',
    );
    const box = await a.port.getBox(alice, target);
    expect(box).toMatchObject({ photoCount: 0, photos: [], aiReview: { status: 'pending' } });
    await rejectsWith(
      a.port.uploadPhoto(alice, { ...target, base64: '!!!', contentType: 'image/png' }),
      'invalid_argument',
    );
  });

  it('lê, transcreve e remove áudios da caixa', async () => {
    const { code } = await a.port.createBox(alice, { moveId });
    const path = `moves/${moveId}/boxes/${code}/audios/a1`;
    const storagePath = path + '.webm';
    await a.files.upload(storagePath, new Uint8Array([1, 2, 3]), 'audio/webm');
    await setDoc(doc(a.db, path), {
      ...syncStamp(),
      storagePath,
      contentType: 'audio/webm',
      durationMs: 1200,
      sizeBytes: 3,
      transcript: null,
      uploadedBy: alice.uid,
      createdAt: new Date().toISOString(),
    });
    await updateDoc(doc(a.db, 'moves', moveId, 'boxes', code), { audioCount: 1, ...syncStamp() });
    const audio = await a.port.getMedia(alice, { type: 'audio', path, includeContent: true });
    expect(audio.media).toMatchObject({ base64: 'AQID', sizeBytes: 3, transcript: null });
    const listed = await a.port.listMedia(alice, {
      type: 'audio',
      onlyWithoutDescription: false,
      moveId,
      onlyWithoutTranscript: true,
    });
    expect(listed.audios.map((item) => item.path)).toContain(path);
    const transcribed = await a.port.setMediaText(alice, {
      mediaType: 'audio',
      field: 'transcript',
      path,
      text: 'Copos e pratos',
    });
    expect(transcribed).toMatchObject({
      transcript: 'Copos e pratos',
      transcribedBy: 'ai',
      transcribedSource: { via: 'mcp', model: 'mcp' },
    });
    const preview = await a.port.resolveMedia(alice, path);
    expect(preview.blob.size).toBeGreaterThan(0);
    expect(preview.text).toBe('Copos e pratos');
    await rejectsWith(b.port.resolveMedia(bob, path), 'not_found');
    await updateDoc(doc(a.db, path), {
      deleted: true,
      deletedAt: new Date().toISOString(),
      deletedBy: alice.uid,
      ...syncStamp(),
    });
    await updateDoc(doc(a.db, `moves/${moveId}/boxes/${code}`), {
      audioCount: 0,
      'aiReview.status': 'pending',
      ...syncStamp(),
    });
    const box = await a.port.getBox(alice, { moveId, boxCode: code });
    expect(box).toMatchObject({ audioCount: 0, aiReview: { status: 'pending' } });
    await rejectsWith(
      a.port.getMedia(alice, { type: 'audio', path, includeContent: false }),
      'not_found',
    );
  });

  it('edita a planta (cômodos e móveis, com remoção lógica) e o caminhão', async () => {
    const room = await a.port.upsertRoom(alice, {
      moveId,
      name: 'Sala',
      kind: 'living',
      x: 0,
      y: 0,
      width: 4,
      depth: 3,
    });
    const sofa = await a.port.upsertFurniture(alice, {
      moveId,
      name: 'Sofá',
      kind: 'furniture',
      w: 2,
      d: 0.9,
      h: 0.8,
      roomId: room.id,
      rotation: 0,
      transport: 'truck',
      modelId: 'sofa',
    });
    expect(sofa).toMatchObject({ x: 2, z: 1.5, roomId: room.id });
    const query = 'onde está o sofa?';
    await rejectsWith(b.port.searchFurniture(bob, { moveId, query }), 'not_found');
    expect(await a.port.searchFurniture(alice, { moveId, query })).toMatchObject({
      furniture: [
        { id: sofa.id, dimensions: { width: 2, depth: 0.9, height: 0.8 }, transport: 'truck' },
      ],
    });
    await a.port.upsertRoom(alice, { moveId, id: room.id, name: 'Sala de estar' });
    expect(await a.port.searchFurniture(alice, { moveId, query: 'sala de estar' })).toMatchObject({
      furniture: [{ id: sofa.id, roomName: 'Sala de estar' }],
    });
    await a.port.upsertFurniture(alice, {
      moveId,
      id: sofa.id,
      transport: 'car',
      materialId: 'linen',
      roomId: null,
    });
    let plan = await a.port.getApartmentPlan(alice, { moveId });
    expect(plan.rooms[0]).toMatchObject({ name: 'Sala de estar' });
    expect(plan.furniture[0]).toMatchObject({ transport: 'car', materialId: 'linen' });
    expect(plan.furniture[0]).not.toHaveProperty('roomId');
    await a.port.removeFurniture(alice, { moveId, furnitureId: sofa.id });
    plan = await a.port.getApartmentPlan(alice, { moveId });
    expect(plan.furniture).toEqual([]);
    expect(await a.port.searchFurniture(alice, { moveId, query })).toEqual({ furniture: [] });
    await rejectsWith(a.port.upsertFurniture(alice, { moveId, id: sofa.id, h: 1 }), 'not_found');

    const truck = await a.port.updateTruckConfig(alice, { moveId, preset: 'large' });
    expect(truck.config.preset).toBe('large');
    expect((await a.port.getTruckPlan(alice, { moveId })).config.truck).toEqual(truck.config.truck);
    const summary = await a.port.getMove(alice, { moveId });
    expect(summary.apartment).toEqual({ exists: true });
    expect(summary.truck).toEqual({ exists: true });
    expect(summary).not.toHaveProperty('boxes');
  });

  it('boxes_change_box_code com as rules: copia subcoleções, referências, lápide e é idempotente', async () => {
    const other = (await a.port.upsertMove(alice, { name: 'Códigos' })).id;
    const box = await a.port.createBox(alice, { moveId: other, name: 'Panelas' });
    const ref = { moveId: other, boxCode: box.code };
    const item = await a.port.upsertItem(alice, { ...ref, name: 'Panela', quantity: 2 });
    await a.port.uploadPhoto(alice, {
      ...ref,
      itemId: item.id,
      base64: PNG,
      contentType: 'image/png',
    });
    await a.port.uploadPhoto(alice, { ...ref, base64: PNG, contentType: 'image/png' });
    const child = await a.port.createBox(alice, { moveId: other });
    await a.port.updateBox(alice, { moveId: other, boxCode: child.code, parentBoxCode: box.code });
    expect((await a.port.createBox(alice, { moveId: other, prefix: 'CR' })).code).toBe('CR-001');

    await rejectsWith(b.port.changeBoxCode(bob, { ...ref, prefix: 'CR' }), 'not_found');
    const changed = await a.port.changeBoxCode(alice, { ...ref, prefix: 'CR' });
    expect(changed).toMatchObject({ code: 'CR-002', transport: 'car', renamedFrom: box.code });
    const details = await a.port.getBox(alice, { moveId: other, boxCode: 'CR-002' });
    expect(details.items[0]).toMatchObject({ name: 'Panela', quantity: 2 });
    expect(details.items[0]?.photos).toHaveLength(1);
    expect(details.photos).toHaveLength(1);
    expect(details.childBoxes.map((c) => c.code)).toEqual([child.code]);
    expect((await getDoc(doc(a.db, 'moves', other, 'boxes', box.code))).data()).toMatchObject({
      renamedTo: 'CR-002',
    });
    await rejectsWith(a.port.getBox(alice, ref), 'not_found');
    expect((await a.port.changeBoxCode(alice, { ...ref, prefix: 'CR' })).code).toBe('CR-002');
    // Lápide não reaparece: CX continua a sequência.
    expect((await a.port.createBox(alice, { moveId: other })).code).toBe('CX-003');
  });
});
