/**
 * Testes contra o emulador do Firestore (docker compose: 127.0.0.1:8080).
 * Pulados quando FIRESTORE_EMULATOR_HOST não está definido.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { deleteApp, initializeApp, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { AppToolError, type Photo, type ToolContext } from '@nossa-mudanca/app-tools';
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
    const links = { issue: async (_ctx: ToolContext, photo: Photo) => ({ url: 'https://x/' + photo.id, expiresAt: '2100-01-01T00:00:00.000Z' }) };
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

  it('lista só as mudanças em que o usuário é membro', async () => {
    const ids = (await port.listMoves(alice)).moves.map((move) => move.id);
    expect(ids).toContain(moveId);
    expect(ids).not.toContain(otherMove);
  });

  it('não-membro não lê nem escreve em nenhuma ferramenta', async () => {
    const created = await port.createBox(alice, { moveId });
    const item = await port.addItem(alice, { moveId, boxCode: created.code, name: 'Copo', quantity: 1 });
    const box = { moveId, boxCode: created.code };
    const photoPath = `moves/${moveId}/boxes/${created.code}/photos/x`;
    await expectNotFound(port.listBoxes(bob, { moveId }));
    await expectNotFound(port.getBox(bob, box));
    await expectNotFound(port.createBox(bob, { moveId }));
    await expectNotFound(port.updateBox(bob, { ...box, category: 'x' }));
    await expectNotFound(port.addItem(bob, { ...box, name: 'x', quantity: 1 }));
    await expectNotFound(port.updateItem(bob, { ...box, itemId: item.id, quantity: 9 }));
    await expectNotFound(port.removeItem(bob, { ...box, itemId: item.id }));
    await expectNotFound(port.listPhotos(bob, { moveId, onlyWithoutDescription: false }));
    await expectNotFound(port.getPhotoImage(bob, { path: photoPath }));
    await expectNotFound(port.setPhotoDescription(bob, { path: photoPath, description: 'x' }));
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
    const first = await port.addItem(alice, { ...box, name: 'Panela de pressão', quantity: 1 });
    const merged = await port.addItem(alice, { ...box, name: 'panela de pressao', quantity: 2 });
    expect(merged.id).toBe(first.id);
    expect(merged.quantity).toBe(3);
    const second = await port.addItem(alice, { ...box, name: 'Talheres', quantity: 1 });
    await port.updateItem(alice, { ...box, itemId: second.id, description: 'Faqueiro' });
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
    const item = await port.addItem(alice, { ...box, name: 'Abajur', quantity: 1 });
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

    const pending = await port.listPhotos(alice, { ...box, onlyWithoutDescription: true });
    expect(pending.photos.map((p) => p.id)).toEqual([boxPhoto.id]);
    expect(pending.photos[0].url).toContain(boxPhoto.id);
    const ofItem = await port.listPhotos(alice, { ...box, itemId: item.id, onlyWithoutDescription: false });
    expect(ofItem.photos.map((p) => p.id)).toEqual([itemPhoto.id]);

    const described = await port.setPhotoDescription(alice, { path: boxPhoto.path, description: 'Caixa fechada' });
    expect(described).toMatchObject({ description: 'Caixa fechada', describedBy: 'ai' });
    expect((await port.listPhotos(alice, { ...box, onlyWithoutDescription: true })).photos).toEqual([]);
    const image = await port.getPhotoImage(alice, { path: itemPhoto.path });
    expect(image).toMatchObject({ base64: png, mimeType: 'image/png' });

    await port.removeItem(alice, { ...box, itemId: item.id });
    expect(files.files.has(itemPhoto.storagePath)).toBe(false);
  });
});
