/**
 * Testes contra o emulador do Firestore (docker compose: 127.0.0.1:2303).
 * Pulados quando FIRESTORE_EMULATOR_HOST não está definido.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { deleteApp, initializeApp, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { AppToolError, EMBEDDING_MODEL, type ToolContext } from '@nossa-mudanca/app-tools';
import { FirestoreAppTools, type PhotoFiles } from './firestore-app-tools.js';

const emulator = !!process.env.FIRESTORE_EMULATOR_HOST;

class MemoryFiles implements PhotoFiles {
  readonly files = new Map<string, Buffer>();
  async save(path: string, data: Buffer) { this.files.set(path, data); }
  async read(path: string) {
    const data = this.files.get(path);
    if (!data) throw new Error('missing');
    return data;
  }
  async remove(path: string) { this.files.delete(path); }
}

describe.skipIf(!emulator)('FirestoreAppTools (emulador)', () => {
  let app: App;
  let db: Firestore;
  let files: MemoryFiles;
  let port: FirestoreAppTools;
  const alice: ToolContext = { uid: 'test-alice' };
  const bob: ToolContext = { uid: 'test-bob' };
  const moveId = 'test-' + randomUUID();
  const otherMove = 'test-' + randomUUID();

  beforeAll(async () => {
    app = initializeApp({ projectId: process.env.GCLOUD_PROJECT ?? 'nossamudanca' }, 'test-' + randomUUID());
    db = getFirestore(app);
    files = new MemoryFiles();
    const links = { issue: async (_ctx: ToolContext, media: { path: string }) => ({ url: 'https://x/' + media.path, expiresAt: '2100-01-01T00:00:00.000Z' }) };
    port = new FirestoreAppTools(db, files, links);
    await db.doc(`moves/${moveId}`).set({ name: 'Casa nova', members: [alice.uid], createdBy: alice.uid });
    await db.doc(`moves/${otherMove}`).set({ name: 'Do Bob', members: [bob.uid], createdBy: bob.uid, lastBoxSequence: 7 });
  });

  afterAll(async () => {
    if (!db) return;
    await db.recursiveDelete(db.doc(`moves/${moveId}`));
    await db.recursiveDelete(db.doc(`moves/${otherMove}`));
    await deleteApp(app);
  });

  const expectNotFound = (promise: Promise<unknown>) =>
    expect(promise).rejects.toSatisfy((error) => error instanceof AppToolError && error.code === 'not_found');

  it('atualiza e limpa etiqueta sem sobrescrever campos omitidos', async () => {
    const box = await port.createBox(alice, { moveId, name: 'Keep', category: 'Kitchen' });
    const boxCode = box.code;
    const ref = db.doc(`moves/${moveId}/boxes/${boxCode}`);
    expect(await port.updateBox(alice, { moveId, boxCode, labeled: true })).toMatchObject({ name: 'Keep', category: 'Kitchen', labeled: true });
    expect((await ref.get()).data()).toMatchObject({ labeledBy: alice.uid });
    expect(await port.getBox(alice, { moveId, boxCode })).toMatchObject({ labeled: true });
    expect(await port.updateBox(alice, { moveId, boxCode, parentBoxCode: null, labeled: false })).toMatchObject({ labeled: false, labeledAt: null, category: 'Kitchen' });
    expect((await ref.get()).data()).not.toHaveProperty('labeledAt');
  });

  it('lista só as mudanças em que o usuário é membro', async () => {
    const ids = (await port.listMoves(alice)).moves.map((move) => move.id);
    expect(ids).toContain(moveId);
    expect(ids).not.toContain(otherMove);
  });

  it('não-membro não lê nem escreve em nenhuma ferramenta', async () => {
    const created = await port.createBox(alice, { moveId });
    const item = await port.upsertItem(alice, { moveId, boxCode: created.code, name: 'Copo', quantity: 1 });
    const box = { moveId, boxCode: created.code };
    const photoPath = `moves/${moveId}/boxes/${created.code}/photos/x`;
    await expectNotFound(port.listBoxes(bob, { moveId }));
    await expectNotFound(port.getBox(bob, box));
    await expectNotFound(port.createBox(bob, { moveId }));
    await expectNotFound(port.updateBox(bob, { ...box, category: 'x' }));
    await expectNotFound(port.upsertItem(bob, { ...box, name: 'x', quantity: 1 }));
    await expectNotFound(port.upsertItem(bob, { ...box, id: item.id, quantity: 9 }));
    await expectNotFound(port.removeItem(bob, { ...box, itemId: item.id }));
    await expectNotFound(port.listMedia(bob, { type: 'photo', onlyWithoutTranscript: false, moveId, onlyWithoutDescription: false }));
    await expectNotFound(port.getMedia(bob, { type: 'photo', path: photoPath, includeContent: true }));
    await expectNotFound(port.setMediaText(bob, { mediaType: 'photo', field: 'description', path: photoPath, text: 'x' }));
    await expectNotFound(port.uploadPhoto(bob, { ...box, base64: 'AAAA', contentType: 'image/png' }));
    await expectNotFound(port.listBoxes(alice, { moveId: 'test-inexistente' }));
    // Nada mudou para a Alice.
    expect((await port.getBox(alice, box)).items).toEqual([expect.objectContaining({ name: 'Copo', quantity: 1 })]);
  });

  it('sequência CX-NNN em transação, sem colisão sob concorrência', async () => {
    const before = (await db.doc(`moves/${moveId}`).get()).data()?.lastBoxSequence ?? 0;
    const boxes = await Promise.all(Array.from({ length: 5 }, () => port.createBox(alice, { moveId, category: 'Cozinha' })));
    const sequences = boxes.map((box) => box.sequence).sort((a, b) => a - b);
    expect(sequences).toEqual([1, 2, 3, 4, 5].map((n) => before + n));
    expect(new Set(boxes.map((box) => box.code)).size).toBe(5);
    for (const box of boxes) expect(box.code).toBe('CX-' + String(box.sequence).padStart(3, '0'));
    expect((await db.doc(`moves/${moveId}`).get()).data()?.lastBoxSequence).toBe(before + 5);
  });

  it('pula códigos existentes se o contador estiver defasado', async () => {
    await db.doc(`moves/${otherMove}/boxes/CX-008`).set({ code: 'CX-008', sequence: 8 });
    const box = await port.createBox(bob, { moveId: otherMove });
    expect(box.code).toBe('CX-009');
  });

  it('itens: soma por nome, edita, remove e mantém itemCount', async () => {
    const { code } = await port.createBox(alice, { moveId, dimensions: { widthCm: 40, heightCm: 30, depthCm: 30 } });
    const box = { moveId, boxCode: code };
    const first = await port.upsertItem(alice, { ...box, name: 'Panela de pressão', quantity: 1 });
    const merged = await port.upsertItem(alice, { ...box, name: 'panela de pressao', quantity: 2 });
    expect(merged.id).toBe(first.id);
    expect(merged.quantity).toBe(3);
    const second = await port.upsertItem(alice, { ...box, name: 'Talheres', quantity: 1 });
    await port.upsertItem(alice, { ...box, id: second.id, description: 'Faqueiro' });
    let details = await port.getBox(alice, box);
    expect(details.itemCount).toBe(2);
    expect(details.items.find((item) => item.id === second.id)?.description).toBe('Faqueiro');
    await port.removeItem(alice, { ...box, itemId: first.id });
    details = await port.getBox(alice, box);
    expect(details.itemCount).toBe(1);
    expect(details.updatedBy).toBe(alice.uid);
  });

  it('migra itens do formato antigo (array no documento)', async () => {
    await db.doc(`moves/${moveId}/boxes/CX-900`).set({
      code: 'CX-900', sequence: 900, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
      items: [{ id: 'legacy1', name: 'Livros', quantity: 4 }],
    });
    const details = await port.getBox(alice, { moveId, boxCode: 'CX-900' });
    expect(details.items).toEqual([expect.objectContaining({ id: 'legacy1', name: 'Livros', quantity: 4 })]);
    expect((await db.doc(`moves/${moveId}/boxes/CX-900`).get()).data()?.items).toBeUndefined();
  });

  it('fotos: upload na caixa e no item, filtros e descrição pela IA', async () => {
    const { code } = await port.createBox(alice, { moveId });
    const box = { moveId, boxCode: code };
    const item = await port.upsertItem(alice, { ...box, name: 'Abajur', quantity: 1 });
    const png = Buffer.from('89504e470d0a1a0a', 'hex').toString('base64');
    const boxPhoto = await port.uploadPhoto(alice, { ...box, base64: png, contentType: 'image/png' });
    const itemPhoto = await port.uploadPhoto(alice, { ...box, itemId: item.id, base64: png, contentType: 'image/png', description: 'Abajur azul' });
    expect(boxPhoto.path).toBe(`moves/${moveId}/boxes/${code}/photos/${boxPhoto.id}`);
    expect(boxPhoto.storagePath).toBe(`${boxPhoto.path}.png`);
    expect(itemPhoto.itemId).toBe(item.id);
    expect(itemPhoto.describedBy).toBe('ai');
    expect(files.files.has(itemPhoto.storagePath)).toBe(true);

    const details = await port.getBox(alice, box);
    expect(details.photoCount).toBe(1);
    expect(details.photos.map((p) => p.id)).toEqual([boxPhoto.id]);
    expect(details.items[0].photoCount).toBe(1);
    expect(details.items[0].photos.map((p) => p.id)).toEqual([itemPhoto.id]);

    const pending = await port.listMedia(alice, { type: 'photo', onlyWithoutTranscript: false, ...box, onlyWithoutDescription: true });
    expect(pending.photos.map((p) => p.id)).toEqual([boxPhoto.id]);
    expect(pending.photos[0].url).toContain(boxPhoto.path);
    const ofItem = await port.listMedia(alice, { type: 'photo', onlyWithoutTranscript: false, ...box, itemId: item.id, onlyWithoutDescription: false });
    expect(ofItem.photos.map((p) => p.id)).toEqual([itemPhoto.id]);

    const described = await port.setMediaText(alice, { mediaType: 'photo', field: 'description', path: boxPhoto.path, text: 'Caixa fechada' });
    expect(described).toMatchObject({ description: 'Caixa fechada', describedBy: 'ai', describedSource: { via: 'mcp', model: 'mcp', at: expect.any(String) } });
    expect((await port.listMedia(alice, { type: 'photo', onlyWithoutTranscript: false, ...box, onlyWithoutDescription: true })).photos).toEqual([]);
    const image = await port.getMedia(alice, { type: 'photo', path: itemPhoto.path, includeContent: true });
    expect(image).toMatchObject({ type: 'photo', image: { data: png, mimeType: 'image/png' }, media: { url: expect.any(String) } });

    await db.doc(boxPhoto.path).update({ deleted: true, deletedAt: new Date().toISOString(), deletedBy: alice.uid });
    await db.doc(boxPhoto.path.split('/photos/')[0]).update({ photoCount: 0, 'aiReview.status': 'pending', 'aiReview.contentChangedAt': new Date().toISOString() });
    const afterPhoto = await port.getBox(alice, box);
    expect(afterPhoto.photos).toEqual([]);
    expect(afterPhoto.photoCount).toBe(0);
    await expectNotFound(port.getMedia(alice, { type: 'photo', path: boxPhoto.path, includeContent: true }));

    // Soft delete: nada é apagado fisicamente, só some das listagens.
    await port.removeItem(alice, { ...box, itemId: item.id });
    expect(files.files.has(itemPhoto.storagePath)).toBe(true);
    expect((await db.doc(itemPhoto.path).get()).exists).toBe(true);
    expect((await db.doc(`moves/${moveId}/boxes/${code}/items/${item.id}`).get()).data()).toMatchObject({ deletedBy: alice.uid });
    expect((await port.getBox(alice, box)).items).toEqual([]);
    expect((await port.listMedia(alice, { type: 'photo', onlyWithoutTranscript: false, ...box, onlyWithoutDescription: false })).photos).toEqual([]);
    await expectNotFound(port.getMedia(alice, { type: 'photo', path: itemPhoto.path, includeContent: true }));
  });

  it('remoção manual da caixa é lógica: some da lista, mantém o doc e não reutiliza o código', async () => {
    const created = await port.createBox(alice, { moveId, name: 'Panelas' });
    expect(created.name).toBe('Panelas');
    await port.upsertItem(alice, { moveId, boxCode: created.code, name: 'Wok', quantity: 1 });
    await db.doc(`moves/${moveId}/boxes/${created.code}`).update({ deleted: true, deletedAt: new Date().toISOString(), deletedBy: alice.uid });
    expect((await port.listBoxes(alice, { moveId })).boxes.map((b) => b.code)).not.toContain(created.code);
    await expectNotFound(port.getBox(alice, { moveId, boxCode: created.code }));
    await expectNotFound(port.upsertItem(alice, { moveId, boxCode: created.code, name: 'x', quantity: 1 }));
    expect((await db.doc(`moves/${moveId}/boxes/${created.code}`).get()).data()?.deletedAt).toBeTypeOf('string');
    const next = await port.createBox(alice, { moveId });
    expect(next.sequence).toBe(created.sequence + 1);
  });

  it('caixa dentro de caixa: parentBoxCode validado, filhas no boxes_get_box e no resumo', async () => {
    const expectInvalid = (promise: Promise<unknown>) =>
      expect(promise).rejects.toSatisfy((error) => error instanceof AppToolError && error.code === 'invalid_argument');
    const a = await port.createBox(alice, { moveId, name: 'Mãe' });
    const b = await port.createBox(alice, { moveId, name: 'Filha' });
    const c = await port.createBox(alice, { moveId, name: 'Neta' });
    expect(a.parentBoxCode).toBeNull();
    expect((await port.updateBox(alice, { moveId, boxCode: b.code, parentBoxCode: a.code })).parentBoxCode).toBe(a.code);
    await port.updateBox(alice, { moveId, boxCode: c.code, parentBoxCode: b.code, name: 'Neta 2' });
    await expectInvalid(port.updateBox(alice, { moveId, boxCode: a.code, parentBoxCode: a.code }));
    await expectInvalid(port.updateBox(alice, { moveId, boxCode: a.code, parentBoxCode: c.code }));
    await expectNotFound(port.updateBox(alice, { moveId, boxCode: a.code, parentBoxCode: 'CX-999' }));
    await expectNotFound(port.updateBox(bob, { moveId, boxCode: a.code, parentBoxCode: null }));
    // Caixa de outra mudança não serve de mãe.
    await db.doc(`moves/${otherMove}/boxes/CX-777`).set({ code: 'CX-777', sequence: 777 });
    await expectNotFound(port.updateBox(alice, { moveId, boxCode: a.code, parentBoxCode: 'CX-777' }));
    const listed = (await port.listBoxes(alice, { moveId })).boxes;
    expect(listed.find((box) => box.code === c.code)).toMatchObject({ name: 'Neta 2', parentBoxCode: b.code });
    const mother = await port.getBox(alice, { moveId, boxCode: a.code });
    expect(mother.childBoxes).toEqual([{ code: b.code, name: 'Filha' }]);
    // Remover a mãe não altera a filha; null tira de dentro.
    await db.doc(`moves/${moveId}/boxes/${a.code}`).update({ deleted: true, deletedAt: new Date().toISOString(), deletedBy: alice.uid });
    expect((await port.getBox(alice, { moveId, boxCode: b.code })).parentBoxCode).toBe(a.code);
    expect((await port.updateBox(alice, { moveId, boxCode: b.code, parentBoxCode: null })).parentBoxCode).toBeNull();
    expect((await port.getBox(alice, { moveId, boxCode: b.code })).childBoxes).toEqual([{ code: c.code, name: 'Neta 2' }]);
  });

  it('boxes_search rankeia o índice com o embedding do servidor só após checar membership', async () => {
    const id = 'search-' + randomUUID();
    const move = db.doc(`moves/${id}`);
    await move.set({ name: 'Busca', members: [alice.uid] });
    const vector = Array.from({ length: EMBEDDING_MODEL.dims }, (_, i) => Number(i === 0));
    let calls = 0;
    const searchPort = new FirestoreAppTools(db, files, { issue: async () => ({ url: '', expiresAt: '' }) }, undefined, async () => { calls += 1; return vector; });
    try {
      const { code: boxCode } = await port.createBox(alice, { moveId: id });
      const item = await port.upsertItem(alice, { moveId: id, boxCode, name: 'Adaptador', quantity: 1 });
      await move.collection('embeddings').doc('indexed-item').set({
        path: `${move.path}/boxes/${boxCode}/items/${item.id}`, model: EMBEDDING_MODEL.id, dims: EMBEDDING_MODEL.dims, vector, text: 'Adaptador', entity: 'item', chunk: 0,
      });
      const input = { moveId: id, query: 'periférico para monitor' };
      await expectNotFound(searchPort.searchBoxes(bob, input));
      expect(calls).toBe(0);
      expect(await searchPort.searchBoxes(alice, input)).toMatchObject({ mode: 'vector', hits: [{ boxCode, itemName: 'Adaptador', source: 'item', score: 1 }] });
      expect(calls).toBe(1);
    } finally {
      await db.recursiveDelete(move);
    }
  });

  it('cria mudança com o criador em members e edita sem tocar em members', async () => {
    const move = await port.upsertMove({ ...alice, name: 'Alice' }, {
      name: 'Apê novo',
      origin: { address: 'Rua A, 1' },
      notes: 'Mudança de SP para Campinas',
    });
    try {
      expect(move).toMatchObject({ members: [alice.uid], createdBy: alice.uid, memberProfiles: { [alice.uid]: { name: 'Alice' } } });
      expect(move.origin).toEqual({ address: 'Rua A, 1', scheduledAt: '' });
      const updated = await port.upsertMove(alice, { id: move.id,
        origin: { scheduledAt: '2026-03-01T09:00' },
        destination: { address: 'Rua B, 2' },
        notes: 'Notas novas',
      });
      expect(updated.origin).toEqual({ address: 'Rua A, 1', scheduledAt: '2026-03-01T09:00' });
      expect(updated).toMatchObject({ destination: { address: 'Rua B, 2', scheduledAt: '' }, notes: 'Notas novas', members: [alice.uid] });
      await expectNotFound(port.upsertMove(bob, { id: move.id, name: 'hack' }));
    } finally {
      await db.recursiveDelete(db.doc(`moves/${move.id}`));
    }
  });

  it('planta: cômodos e móveis com goesInTruck e remoção lógica', async () => {
    await expectNotFound(port.upsertRoom(bob, { moveId, name: 'Sala', kind: 'living', x: 0, y: 0, width: 4, depth: 3 }));
    await expect(port.upsertFurniture(alice, { moveId, name: 'Sofá', kind: 'furniture', w: 2, d: 0.9, h: 0.8, rotation: 0, transport: 'truck', modelId: 'sofa' }))
      .rejects.toSatisfy((e) => e instanceof AppToolError && e.code === 'invalid_argument');
    const room = await port.upsertRoom(alice, { moveId, name: 'Sala', kind: 'living', x: 0, y: 0, width: 4, depth: 3 });
    const sofa = await port.upsertFurniture(alice, { moveId, name: 'Sofá', kind: 'furniture', w: 2, d: 0.9, h: 0.8, rotation: 0, transport: 'truck', modelId: 'sofa', roomId: room.id });
    expect(sofa).toMatchObject({ x: 2, z: 1.5, roomId: room.id, transport: 'truck', modelId: 'sofa' });
    const query = 'onde está o sofa?';
    await expectNotFound(port.searchFurniture(bob, { moveId, query }));
    const furniture = { id: sofa.id, roomName: 'Sala', dimensions: { width: 2, depth: 0.9, height: 0.8 }, transport: 'truck' };
    expect((await port.getApartmentPlan(alice, { moveId })).furniture).toMatchObject([furniture]);
    expect(await port.searchFurniture(alice, { moveId, query })).toMatchObject({ furniture: [furniture] });
    await port.upsertFurniture(alice, { moveId, id: sofa.id, transport: 'car', materialId: 'linen', roomId: null });
    await port.upsertRoom(alice, { moveId, id: room.id, name: 'Sala de estar' });
    await expect(port.upsertFurniture(alice, { moveId, id: sofa.id, roomId: 'nope' })).rejects.toBeInstanceOf(AppToolError);
    let plan = await port.getApartmentPlan(alice, { moveId });
    expect(plan.rooms[0].name).toBe('Sala de estar');
    expect(plan.furniture[0]).toMatchObject({ id: sofa.id, transport: 'car', materialId: 'linen' });
    expect(plan.furniture[0].roomId).toBeUndefined();
    await port.removeFurniture(alice, { moveId, furnitureId: sofa.id });
    plan = await port.getApartmentPlan(alice, { moveId });
    expect(plan.furniture).toEqual([]);
    const stored = (await db.doc(`moves/${moveId}/plans/apartment`).get()).data();
    expect(stored?.furniture[0]).toMatchObject({ id: sofa.id, deletedBy: alice.uid });
  });

  it('caminhão: lê padrão, aplica preset e medida de caixa sem perder o resultado salvo', async () => {
    expect((await port.getTruckPlan(alice, { moveId })).config.preset).toBe('medium');
    await db.doc(`moves/${moveId}/plans/truck`).set({ version: 1, placements: [{ id: 'CX-001' }], unplaced: [], computedAt: 't', signature: 's' });
    const small = await port.updateTruckConfig(alice, { moveId, preset: 'small' });
    expect(small.config).toMatchObject({ preset: 'small', truck: { length: 3, width: 1.8, height: 1.9 } });
    const custom = await port.updateTruckConfig(alice, { moveId, truck: { length: 5, width: 2, height: 2 }, defaultBoxCm: { width: 50, height: 40, depth: 40 } });
    expect(custom.config).toMatchObject({ preset: 'custom', defaultBoxCm: { width: 50, height: 40, depth: 40 } });
    expect(custom.load?.placements).toEqual([{ id: 'CX-001' }]);
    await expectNotFound(port.getTruckPlan(bob, { moveId }));
  });

  it('pendências de mídia na mudança inteira, texto da foto e resumo', async () => {
    const other = 'test-' + randomUUID();
    await db.doc(`moves/${other}`).set({ name: 'Pendências', members: [alice.uid], createdBy: alice.uid });
    try {
      const box = await port.createBox(alice, { moveId: other, name: 'Cozinha' });
      const ref = { moveId: other, boxCode: box.code };
      const item = await port.upsertItem(alice, { ...ref, name: 'Panela', quantity: 1 });
      const png = Buffer.from('89504e470d0a1a0a', 'hex').toString('base64');
      const boxPhoto = await port.uploadPhoto(alice, { ...ref, base64: png, contentType: 'image/png' });
      const itemPhoto = await port.uploadPhoto(alice, { ...ref, itemId: item.id, base64: png, contentType: 'image/png', description: 'Panela inox' });
      const audioPath = `moves/${other}/boxes/${box.code}/audios/a1`;
      await db.doc(audioPath).set({ storagePath: audioPath + '.webm', contentType: 'audio/webm', durationMs: 1, sizeBytes: 1, transcript: null, uploadedBy: alice.uid, createdAt: 'z' });
      const deleted = await port.uploadPhoto(alice, { ...ref, base64: png, contentType: 'image/png' });
      await db.doc(deleted.path).update({ deleted: true, deletedAt: new Date().toISOString(), deletedBy: alice.uid });


      const { pending } = await port.listPendingMedia(alice, { moveId: other });
      const byPath = Object.fromEntries(pending.map((p) => [p.path, p]));
      expect(Object.keys(byPath).sort()).toEqual([audioPath, boxPhoto.path, itemPhoto.path].sort());
      expect(byPath[boxPhoto.path]).toMatchObject({ kind: 'photo', boxName: 'Cozinha', missing: ['photo_description', 'photo_text'] });
      expect(byPath[itemPhoto.path]).toMatchObject({ itemId: item.id, itemName: 'Panela', missing: ['photo_text'] });
      expect(byPath[audioPath]).toMatchObject({ kind: 'audio', missing: ['audio_transcript'] });
      expect(byPath[audioPath].url).toContain(audioPath);
      const onlyText = await port.listPendingMedia(alice, { moveId: other, kinds: ['photo_text'] });
      expect(onlyText.pending.map((p) => p.missing)).toEqual([['photo_text'], ['photo_text']]);

      // '' = verificado, sem texto: deixa de ser pendente.
      expect(await port.setMediaText(alice, { mediaType: 'photo', field: 'extractedText', path: itemPhoto.path, text: '' })).toMatchObject({ extractedText: '', extractedBy: 'ai', extractedSource: { via: 'mcp', model: 'mcp', at: expect.any(String) } });
      await port.setMediaText(alice, { mediaType: 'photo', field: 'extractedText', path: boxPhoto.path, text: 'FRÁGIL' });
      const summary = await port.getMove(alice, { moveId: other });
      expect(summary.totals).toMatchObject({ boxes: 1, items: 1, photos: 2, audios: 1, pending: { photo_description: 1, photo_text: 0, audio_transcript: 1 }, boxesNeedingReview: 1 });
      expect(summary).not.toHaveProperty('boxes');
      expect(summary.apartment.exists).toBe(false);
      await expectNotFound(port.getMove(bob, { moveId: other }));
      await expectNotFound(port.listPendingMedia(bob, { moveId: other }));
    } finally {
      await db.recursiveDelete(db.doc(`moves/${other}`));
    }
  });

  it('revisão de itens: mídia marca pendente, IA valida com proteção de corrida', async () => {
    const other = 'test-' + randomUUID();
    await db.doc(`moves/${other}`).set({ name: 'Revisão', members: [alice.uid], createdBy: alice.uid });
    try {
      const empty = await port.createBox(alice, { moveId: other, name: 'Vazia' });
      const box = await port.createBox(alice, { moveId: other, name: 'Livros' });
      const legacy = await port.createBox(alice, { moveId: other, name: 'Antiga' });
      const ref = { moveId: other, boxCode: box.code };
      await port.upsertItem(alice, { ...ref, name: 'Livro', quantity: 3 });
      const png = Buffer.from('89504e470d0a1a0a', 'hex').toString('base64');
      const photo = await port.uploadPhoto(alice, { ...ref, base64: png, contentType: 'image/png', description: 'Pilha de livros' });
      // Caixa antiga com áudio e sem aiReview conta como pendente.
      const audioPath = `moves/${other}/boxes/${legacy.code}/audios/a1`;
      await db.doc(audioPath).set({ storagePath: audioPath + '.webm', contentType: 'audio/webm', durationMs: 1, sizeBytes: 1, transcript: 'dois pratos', uploadedBy: alice.uid, createdAt: 'z' });

      expect((await port.listPendingReview(alice, { moveId: other })).boxes.map((entry) => entry.code)).not.toContain(box.code);
      await port.setMediaText(alice, { mediaType: 'photo', field: 'extractedText', path: photo.path, text: '' });
      const result = await port.listPendingReview(alice, { moveId: other });
      const first = result.boxes;
      expect(result.hasMore).toBe(true);
      expect(first.map((b) => b.code).sort()).toEqual([box.code]);
      expect(first.map((b) => b.code)).not.toContain(empty.code);
      const review = first.find((b) => b.code === box.code)!;
      expect(review).toMatchObject({ name: 'Livros', items: [{ name: 'Livro', quantity: 3 }], photos: [{ description: 'Pilha de livros', extractedText: '' }] });
      expect(review.photos[0]).not.toHaveProperty('path');
      expect(review.expectedContentChangedAt).toBeTypeOf('string');
      expect((await port.listPendingReview(alice, { moveId: other, boxCode: legacy.code })).boxes[0]?.audios).toEqual([{ transcript: 'dois pratos' }]);

      // Mídia nova depois da leitura: validar com o contentChangedAt antigo é recusado.
      const stale = review.expectedContentChangedAt;
      await new Promise((resolve) => setTimeout(resolve, 5));
      const second = await port.uploadPhoto(alice, { ...ref, base64: png, contentType: 'image/png' });
      await expect(port.markReviewed(alice, { ...ref, expectedContentChangedAt: stale, items: [{ name: 'Livro', quantity: 3 }] }))
        .rejects.toSatisfy((e) => e instanceof AppToolError && e.code === 'conflict');
      expect((await port.listPendingReview(alice, { moveId: other })).boxes.map((entry) => entry.code)).not.toContain(box.code);
      await port.setMediaText(alice, { mediaType: 'photo', field: 'description', path: second.path, text: 'Outro livro' });
      await port.setMediaText(alice, { mediaType: 'photo', field: 'extractedText', path: second.path, text: '' });
      const fresh = (await port.listPendingReview(alice, { moveId: other })).boxes.find((b) => b.code === box.code)!;
      const validated = await port.markReviewed(alice, { ...ref, expectedContentChangedAt: fresh.expectedContentChangedAt, items: [{ ...review.items[0]!, quantity: 4 }, { name: 'Caderno', quantity: 2 }] });
      expect((await port.getBox(alice, ref)).items.map(({ name, quantity }) => [name, quantity])).toEqual(expect.arrayContaining([['Livro', 4], ['Caderno', 2]]));
      expect((await port.listPendingReview(alice, { moveId: other })).boxes[0]?.code).toBe(legacy.code);
      expect(validated.aiReview).toMatchObject({ status: 'validated', validatedBy: 'ai' });
      expect((await port.listBoxes(alice, { moveId: other })).boxes.find((b) => b.code === box.code)?.aiReview?.status).toBe('validated');
      expect((await port.getMove(alice, { moveId: other })).totals.boxesNeedingReview).toBe(1);

      // Remover mídia volta a pendente.
      await db.doc(second.path).update({ deleted: true, deletedAt: new Date().toISOString(), deletedBy: alice.uid });
    await db.doc(second.path.split('/photos/')[0]).update({ photoCount: 1, 'aiReview.status': 'pending', 'aiReview.contentChangedAt': new Date().toISOString() });
      expect((await port.getBox(alice, ref)).aiReview?.status).toBe('pending');
      await expectNotFound(port.markReviewed(bob, { ...ref, expectedContentChangedAt: null, items: [{ name: 'Livro', quantity: 1 }] }));
    } finally {
      await db.recursiveDelete(db.doc(`moves/${other}`));
    }
  });

  it('áudios: lista pendentes, transcreve e remove logicamente', async () => {
    const { code } = await port.createBox(alice, { moveId });
    const audioPath = `moves/${moveId}/boxes/${code}/audios/a1`;
    files.files.set(audioPath + '.webm', Buffer.from('audio'));
    await db.doc(audioPath).set({ storagePath: audioPath + '.webm', contentType: 'audio/webm', durationMs: 1200, sizeBytes: 5, transcript: null, uploadedBy: alice.uid, createdAt: 'x' });
    await db.doc(`moves/${moveId}/boxes/${code}`).update({ audioCount: 1 });
    const pending = await port.listMedia(alice, { type: 'audio', onlyWithoutDescription: false, moveId, onlyWithoutTranscript: true });
    expect(pending.audios.map((a) => a.path)).toContain(audioPath);
    const content = await port.getMedia(alice, { type: 'audio', path: audioPath, includeContent: true });
    expect(content.type === 'audio' ? content.media.base64 : undefined).toBe(Buffer.from('audio').toString('base64'));
    await expectNotFound(port.getMedia(bob, { type: 'audio', path: audioPath, includeContent: false }));
    expect(await port.setMediaText(alice, { mediaType: 'audio', field: 'transcript', path: audioPath, text: 'Caixa da cozinha' })).toMatchObject({ transcript: 'Caixa da cozinha', transcribedBy: 'ai', transcribedSource: { via: 'mcp', model: 'mcp', at: expect.any(String) } });
    expect((await port.listMedia(alice, { type: 'audio', onlyWithoutDescription: false, moveId, boxCode: code, onlyWithoutTranscript: true })).audios).toEqual([]);
    await db.doc(audioPath).update({ deleted: true, deletedAt: new Date().toISOString(), deletedBy: alice.uid });
    await db.doc(`moves/${moveId}/boxes/${code}`).update({ audioCount: 0, 'aiReview.status': 'pending' });
    expect((await port.listMedia(alice, { type: 'audio', onlyWithoutDescription: false, moveId, boxCode: code, onlyWithoutTranscript: false })).audios).toEqual([]);
    expect((await port.getBox(alice, { moveId, boxCode: code })).audioCount).toBe(0);
  });
  it('contribuidores: arrayUnion do uid em cada escrita; caixas antigas derivam de createdBy/updatedBy', async () => {
    const shared = 'test-' + randomUUID();
    await db.doc(`moves/${shared}`).set({ name: 'Juntos', members: [alice.uid, bob.uid], createdBy: alice.uid });
    try {
      const box = await port.createBox(alice, { moveId: shared, name: 'Panelas' });
      expect(box.contributors).toEqual([alice.uid]);
      const ref = { moveId: shared, boxCode: box.code };
      await port.upsertItem(bob, { ...ref, name: 'Frigideira', quantity: 1 });
      const stored = (await db.doc(`moves/${shared}/boxes/${box.code}`).get()).data();
      expect(stored?.contributors).toEqual([alice.uid, bob.uid]);
      expect(stored?.updatedBy).toBe(bob.uid);
      expect((await port.getBox(alice, ref)).contributors).toEqual([alice.uid, bob.uid]);
      expect((await port.listBoxes(alice, { moveId: shared })).boxes[0]?.contributors).toEqual([alice.uid, bob.uid]);

      // Caixa antiga, sem o campo: deriva e, ao ser regravada, mantém quem já tinha contribuído.
      await db.doc(`moves/${shared}/boxes/CX-900`).set({ code: 'CX-900', sequence: 900, createdBy: 'legacy', updatedBy: 'legacy2', createdAt: 'a', updatedAt: 'a' });
      expect((await port.getBox(alice, { moveId: shared, boxCode: 'CX-900' })).contributors).toEqual(['legacy', 'legacy2']);
      const updated = await port.updateBox(bob, { moveId: shared, boxCode: 'CX-900', parentBoxCode: box.code });
      expect(updated.contributors).toEqual(['legacy', 'legacy2', bob.uid]);
      expect((await port.getBox(alice, { moveId: shared, boxCode: 'CX-900' })).contributors).toEqual(['legacy', 'legacy2', bob.uid]);
      expect((await db.doc(`moves/${shared}/boxes/CX-900`).get()).data()?.contributors).toEqual(['legacy', 'legacy2', bob.uid]);
    } finally {
      await db.recursiveDelete(db.doc(`moves/${shared}`));
    }
  });

  it('prefixos CX/CR/CI e boxes_change_box_code: copia subcoleções, referências, lápide e idempotência', async () => {
    const move = 'test-' + randomUUID();
    await db.doc(`moves/${move}`).set({ name: 'Códigos', members: [alice.uid], createdBy: alice.uid, lastBoxSequence: 3 });
    try {
      const mother = await port.createBox(alice, { moveId: move, name: 'Mãe' });
      expect(mother.code).toBe('CX-004');
      const car = await port.createBox(alice, { moveId: move, prefix: 'CR' });
      expect(car).toMatchObject({ code: 'CR-001', transport: 'car' });
      expect((await db.doc(`moves/${move}`).get()).data()).toMatchObject({ lastBoxSequence: 4, boxSequences: { CX: 4, CR: 1 } });

      const box = await port.createBox(alice, { moveId: move, name: 'Panelas' });
      const ref = { moveId: move, boxCode: box.code };
      const item = await port.upsertItem(alice, { ...ref, name: 'Panela', quantity: 2 });
      await port.uploadPhoto(alice, { ...ref, itemId: item.id, base64: 'AAAA', contentType: 'image/png' });
      await port.uploadPhoto(alice, { ...ref, base64: 'AAAA', contentType: 'image/png' });
      await db.doc(`moves/${move}/boxes/${box.code}/audios/a1`).set({ storagePath: 's', contentType: 'audio/webm', uploadedBy: alice.uid, createdAt: 'a' });
      const child = await port.createBox(alice, { moveId: move });
      await port.updateBox(alice, { moveId: move, boxCode: child.code, parentBoxCode: box.code });
      await db.doc(`moves/${move}/plans/truck`).set({ placements: [{ id: 'box:' + box.code }] });

      const changed = await port.changeBoxCode(alice, { ...ref, prefix: 'CI' });
      expect(changed).toMatchObject({ code: 'CI-001', renamedFrom: box.code, name: 'Panelas', itemCount: 1 });
      const details = await port.getBox(alice, { moveId: move, boxCode: 'CI-001' });
      expect(details.items).toEqual([expect.objectContaining({ name: 'Panela', quantity: 2 })]);
      expect(details.items[0]?.photos).toHaveLength(1);
      expect(details.photos).toHaveLength(1);
      expect(details.photos[0]?.path).toContain('/boxes/CI-001/photos/');
      expect(details.childBoxes).toEqual([{ code: child.code, name: '' }]);
      expect((await port.listMedia(alice, { type: 'audio', onlyWithoutDescription: false, moveId: move, boxCode: 'CI-001', onlyWithoutTranscript: false })).audios).toHaveLength(1);
      expect((await db.doc(`moves/${move}/plans/truck`).get()).data()?.placements).toEqual([{ id: 'box:CI-001' }]);
      const tombstone = (await db.doc(`moves/${move}/boxes/${box.code}`).get()).data();
      expect(tombstone).toMatchObject({ renamedTo: 'CI-001', deletedBy: alice.uid });
      expect((await db.collection(`moves/${move}/boxes/${box.code}/items`).get()).docs[0]?.data()).toMatchObject({ deleted: true, deletedBy: alice.uid });
      await expect(port.getBox(alice, ref)).rejects.toThrow(/agora é CI-001/);
      const listed = (await port.listBoxes(alice, { moveId: move })).boxes.map((b) => b.code);
      expect(listed.sort()).toEqual(['CI-001', 'CR-001', 'CX-004', 'CX-006']);
      // Idempotente: repetir devolve a mesma caixa.
      expect((await port.changeBoxCode(alice, { ...ref, prefix: 'CI' })).code).toBe('CI-001');
      await expectNotFound(port.changeBoxCode(bob, { moveId: move, boxCode: 'CI-001', prefix: 'CX' }));
      // A sequência CX continua após a troca.
      expect((await port.createBox(alice, { moveId: move })).code).toBe('CX-007');
    } finally {
      await db.recursiveDelete(db.doc(`moves/${move}`));
    }
  });
});
