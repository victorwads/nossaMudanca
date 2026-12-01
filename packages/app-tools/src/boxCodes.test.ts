import { describe, expect, it } from 'vitest';
import { changeBoxCode, renameBoxInTruckPlan, type BoxCodeStore, type BoxCodeTransaction, type DocWrite } from './boxCodes.js';
import { boxSequencePatch, boxSequencesOf, goesInTruck, missingBoxError, newBox, toBox, transportOf, type DocData } from './documents.js';
import { formatBoxCode, parseBoxCode, parsePhotoPath } from './paths.js';
import { schemas } from './tools.js';

const DELETE = Symbol('delete');

/** Firestore em memória (caminhos completos), com falha injetável em commit. */
function memoryStore(initial: Record<string, DocData>) {
  const docs = new Map(Object.entries(initial).map(([path, data]) => [path, structuredClone(data)]));
  const state = { commits: 0, failAtCommit: -1, onCommit: undefined as undefined | (() => void) };
  const apply = (write: DocWrite) => {
    if (write.kind === 'delete') return void docs.delete(write.path);
    if (write.kind === 'set') return void docs.set(write.path, { ...write.data });
    const current = docs.get(write.path);
    if (!current) throw new Error('update em documento inexistente: ' + write.path);
    const next: DocData = { ...current };
    for (const [key, value] of Object.entries(write.data)) {
      const [head, ...rest] = key.split('.');
      if (!head) continue;
      if (rest.length) next[head] = { ...((next[head] as DocData | undefined) ?? {}), [rest.join('.')]: value };
      else if (value === DELETE) delete next[head];
      else next[head] = value;
    }
    docs.set(write.path, next);
  };
  const children = (collection: string) =>
    [...docs.entries()]
      .filter(([path]) => path.startsWith(collection + '/') && !path.slice(collection.length + 1).includes('/'))
      .map(([path, data]) => ({ id: path.slice(collection.length + 1), data: structuredClone(data) }));
  const store: BoxCodeStore = {
    get: (path) => Promise.resolve(docs.has(path) ? structuredClone(docs.get(path)) : undefined),
    list: (collection) => Promise.resolve(children(collection)),
    where: (collection, field, value) => Promise.resolve(children(collection).filter((doc) => doc.data[field] === value)),
    commit: (writes) => {
      state.commits += 1;
      if (state.commits === state.failAtCommit) return Promise.reject(new Error('falha simulada'));
      writes.forEach(apply);
      return Promise.resolve();
    },
    transaction: async (run) => {
      const writes: DocWrite[] = [];
      const transaction: BoxCodeTransaction = {
        get: (path) => store.get(path),
        set: (path, data) => writes.push({ kind: 'set', path, data }),
        update: (path, data) => writes.push({ kind: 'update', path, data }),
      };
      const result = await run(transaction);
      state.onCommit?.();
      writes.forEach(apply);
      return result;
    },
    deleteField: () => DELETE,
  };
  return { store, docs, state };
}

const M = 'moves/m';
const B = M + '/boxes';
function fixture() {
  return memoryStore({
    [M]: { members: ['u'], lastBoxSequence: 12 },
    [B + '/CX-012']: { code: 'CX-012', sequence: 12, name: 'Panelas', itemCount: 1, photoCount: 1, audioCount: 1, createdBy: 'u', updatedAt: 't0', contributors: ['u'] },
    [B + '/CX-012/items/i1']: { name: 'Panela', quantity: 2, photoCount: 1 },
    [B + '/CX-012/items/i1/photos/p1']: { storagePath: 'moves/m/boxes/CX-012/items/i1/photos/p1.jpg', description: 'panela' },
    [B + '/CX-012/photos/p2']: { storagePath: 'moves/m/boxes/CX-012/photos/p2.jpg' },
    [B + '/CX-012/audios/a1']: { storagePath: 'moves/m/boxes/CX-012/audios/a1.webm', transcript: 'oi' },
    [B + '/CX-013']: { code: 'CX-013', sequence: 13, parentBoxCode: 'CX-012', updatedAt: 't0' },
    [M + '/plans/truck']: { placements: [{ id: 'box:CX-012', name: 'Panelas (CX-012)' }, { id: 'box:CX-013' }], unplaced: ['box:CX-012'] },
  });
}
function expectOldSubtreeTombstones(docs: Map<string, DocData>) {
  const descendants = [...docs.entries()].filter(([path]) => path.startsWith(B + '/CX-012/'));
  expect(descendants.map(([path]) => path.slice((B + '/CX-012/').length)).sort()).toEqual([
    'audios/a1', 'items/i1', 'items/i1/photos/p1', 'photos/p2',
  ]);
  for (const [, data] of descendants) expect(data).toMatchObject({ deleted: true, deletedAt: 't1', deletedBy: 'u', updatedAt: 't1' });
}

const request = (prefix: 'CX' | 'CR' | 'CI', boxCode = 'CX-012') => ({ moveId: 'm', boxCode, prefix, uid: 'u', now: () => 't1' });

describe('prefixos e sequências', () => {
  it('formata, interpreta e aceita CX/CR/CI nos caminhos', () => {
    expect(formatBoxCode(7, 'CR')).toBe('CR-007');
    expect(parseBoxCode('ci-010')).toEqual({ prefix: 'CI', sequence: 10 });
    expect(parseBoxCode('XX-001')).toBeNull();
    expect(parsePhotoPath('moves/m/boxes/CI-001/photos/p')).toMatchObject({ boxCode: 'CI-001' });
    expect(schemas.boxes_get_box.safeParse({ moveId: 'm', boxCode: 'CR-001' }).success).toBe(true);
    expect(schemas.boxes_get_box.safeParse({ moveId: 'm', boxCode: 'ZZ-001' }).success).toBe(false);
  });

  it('migra lastBoxSequence para boxSequences.CX de forma transparente', () => {
    expect(boxSequencesOf({ lastBoxSequence: 5 })).toEqual({ CX: 5, CR: 0, CI: 0 });
    expect(boxSequencesOf({ lastBoxSequence: 5, boxSequences: { CX: 8, CR: 2 } })).toEqual({ CX: 8, CR: 2, CI: 0 });
    expect(boxSequencePatch('CX', 9)).toEqual({ 'boxSequences.CX': 9, lastBoxSequence: 9 });
    expect(boxSequencePatch('CR', 3)).toEqual({ 'boxSequences.CR': 3 });
  });

  it('transporte: CR nasce no carro; caminhão ignora carro, internas e filhas', () => {
    expect(newBox(1, 'CR-001', { moveId: 'm' }, 't', 'u').document).toMatchObject({ transport: 'car' });
    expect(transportOf({ code: 'CX-001' })).toBe('truck');
    expect(goesInTruck({ code: 'CX-001' })).toBe(true);
    expect(goesInTruck({ code: 'CX-001', transport: 'car' })).toBe(false);
    expect(goesInTruck({ code: 'CR-001' })).toBe(false);
    expect(goesInTruck({ code: 'CI-001' })).toBe(false);
    expect(goesInTruck({ code: 'CX-002', parentBoxCode: 'CX-001' })).toBe(false);
    expect(toBox({ code: 'CX-001', renamedTo: 'CR-001' })).toMatchObject({ renamedTo: 'CR-001', transport: 'truck' });
    expect(missingBoxError('CX-001', { renamedTo: 'CR-001' }).message).toContain('CR-001');
  });

  it('referências no plano do caminhão', () => {
    expect(renameBoxInTruckPlan({ placements: [{ id: 'box:A' }], unplaced: [] }, 'A', 'B')).toEqual({ placements: [{ id: 'box:B' }] });
    expect(renameBoxInTruckPlan({ placements: [{ id: 'box:C' }] }, 'A', 'B')).toBeNull();
  });
});

describe('changeBoxCode', () => {
  it('copia doc e subcoleções, atualiza referências e deixa lápide', async () => {
    const { store, docs } = fixture();
    const box = await changeBoxCode(store, request('CR'));
    expect(box).toMatchObject({ code: 'CR-001', sequence: 1, transport: 'car', renamedFrom: 'CX-012', name: 'Panelas', itemCount: 1 });
    expect(docs.get(M)).toMatchObject({ boxSequences: { CR: 1 }, lastBoxSequence: 12 });
    expect(docs.get(B + '/CR-001/items/i1')).toMatchObject({ name: 'Panela', quantity: 2 });
    expect(docs.get(B + '/CR-001/items/i1/photos/p1')).toMatchObject({ storagePath: 'moves/m/boxes/CX-012/items/i1/photos/p1.jpg' });
    expect(docs.get(B + '/CR-001/photos/p2')).toBeDefined();
    expect(docs.get(B + '/CR-001/audios/a1')).toMatchObject({ transcript: 'oi' });
    expect(docs.get(B + '/CR-001')).not.toHaveProperty('deletedAt');
    expect(docs.get(B + '/CR-001')).toMatchObject({ codeMigration: { from: 'CX-012', state: 'done' } });
    expect(docs.get(B + '/CX-012')).toMatchObject({ deletedAt: 't1', renamedTo: 'CR-001' });
    expect(docs.get(B + '/CX-012')).not.toHaveProperty('codeChange');
    expectOldSubtreeTombstones(docs);
    expect(docs.get(B + '/CX-013')).toMatchObject({ parentBoxCode: 'CR-001' });
    expect(docs.get(M + '/plans/truck')).toMatchObject({
      placements: [{ id: 'box:CR-001', name: 'Panelas (CR-001)' }, { id: 'box:CX-013' }],
      unplaced: ['box:CR-001'],
    });
  });

  it('é idempotente: repetir devolve a mesma caixa sem gastar outra sequência', async () => {
    const { store, docs } = fixture();
    await changeBoxCode(store, request('CI'));
    const again = await changeBoxCode(store, request('CI'));
    expect(again.code).toBe('CI-001');
    expect(docs.get(M)).toMatchObject({ boxSequences: { CI: 1 } });
    await expect(changeBoxCode(store, request('CR'))).rejects.toThrow(/agora é CI-001/);
  });

  it('retoma depois de falhar no meio da cópia', async () => {
    const { store, docs, state } = fixture();
    state.failAtCommit = 1;
    await expect(changeBoxCode(store, request('CR'))).rejects.toThrow('falha simulada');
    expect(docs.get(B + '/CR-001')).toMatchObject({ deletedAt: 't1', codeMigration: { state: 'copying' } });
    expect(docs.get(B + '/CX-012')).toMatchObject({ codeChange: { to: 'CR-001' } });
    expect(docs.get(B + '/CX-012')).not.toHaveProperty('deletedAt');
    await expect(changeBoxCode(store, request('CI'))).rejects.toThrow(/em andamento/);
    const box = await changeBoxCode(store, request('CR'));
    expect(box.code).toBe('CR-001');
    expect(docs.get(B + '/CR-001/items/i1/photos/p1')).toBeDefined();
    expect(docs.get(B + '/CX-012')).toMatchObject({ renamedTo: 'CR-001' });
  });

  it('retoma a limpeza quando a troca já aconteceu', async () => {
    const { store, docs, state } = fixture();
    state.failAtCommit = 2; // 1 = cópia, 2 = limpeza
    await expect(changeBoxCode(store, request('CR'))).rejects.toThrow('falha simulada');
    expect(docs.get(B + '/CX-012')).toMatchObject({ renamedTo: 'CR-001' });
    expect(docs.get(B + '/CX-012/items/i1')).not.toHaveProperty('deletedAt');
    await changeBoxCode(store, request('CR'));
    expectOldSubtreeTombstones(docs);
    expect(docs.get(B + '/CR-001')).toMatchObject({ codeMigration: { state: 'done' } });
  });

  it('copia de novo se a caixa mudou durante a cópia (conflito)', async () => {
    const { store, docs, state } = fixture();
    let changed = false;
    const where = store.where.bind(store);
    void state;
    store.where = (...args) => {
      // Depois da 1ª cópia, antes da troca final: alguém adiciona um item e remove uma foto.
      if (!changed) {
        changed = true;
      docs.set(B + '/CX-012/items/i2', { name: 'Tampa', quantity: 1 });
      docs.delete(B + '/CX-012/photos/p2');
        docs.set(B + '/CX-012', { ...docs.get(B + '/CX-012'), updatedAt: 't0b' });
      }
      return where(...args);
    };
    await changeBoxCode(store, request('CR'));
    expect(changed).toBe(true);
    expect(docs.get(B + '/CR-001/items/i2')).toMatchObject({ name: 'Tampa' });
    expect(docs.get(B + '/CR-001/photos/p2')).toMatchObject({ deleted: true, deletedAt: 't1', deletedBy: 'u' });
  });

  it('recusa o mesmo prefixo, caixa removida e quem não é membro', async () => {
    const { store, docs } = fixture();
    await expect(changeBoxCode(store, request('CX'))).rejects.toThrow(/já usa/);
    await expect(changeBoxCode(store, { ...request('CR'), uid: 'x' })).rejects.toThrow(/Mudança/);
    docs.set(B + '/CX-013', { ...docs.get(B + '/CX-013'), deletedAt: 't' });
    await expect(changeBoxCode(store, request('CR', 'CX-013'))).rejects.toThrow(/não encontrada/);
  });

  it('pula códigos já usados no prefixo de destino', async () => {
    const { store, docs } = fixture();
    docs.set(B + '/CR-001', { code: 'CR-001', deletedAt: 't' });
    expect((await changeBoxCode(store, request('CR'))).code).toBe('CR-002');
  });
});
