import { describe, expect, it } from 'vitest';
import { boxTouch, buildMoveOverview, contributorsOf, newBox, toBox, toTouchedBox, type Move } from './index.js';

describe('contribuidores da caixa', () => {
  it('deriva de createdBy/updatedBy/closed.by em caixas antigas, sem duplicar', () => {
    expect(contributorsOf({ createdBy: 'a', updatedBy: 'b', closed: { by: 'a' } })).toEqual(['a', 'b']);
    expect(contributorsOf({ contributors: ['c', 'a'], updatedBy: 'a' }, ['d', '', undefined])).toEqual(['c', 'a', 'd']);
    expect(toBox({ code: 'CX-001' }).contributors).toEqual([]);
  });

  it('nova caixa já nasce com o criador', () => {
    const { box, document } = newBox(1, 'CX-001', { moveId: 'm' }, '2026-01-01T00:00:00.000Z', 'u1');
    expect(box.contributors).toEqual(['u1']);
    expect(document).toMatchObject({ contributors: ['u1'], createdBy: 'u1' });
  });

  it('boxTouch grava updatedAt/updatedBy e arrayUnion do uid', () => {
    const union = (uid: string) => ({ union: uid });
    expect(boxTouch({ updatedAt: 't', updatedBy: 'u2' }, union)).toEqual({ updatedAt: 't', updatedBy: 'u2', contributors: { union: 'u2' } });
    const patch = boxTouch({ updatedAt: 't', updatedBy: 'u2' }, union);
    expect(toTouchedBox({ contributors: ['u1'], updatedBy: 'u1' }, patch, 'u2')).toMatchObject({ contributors: ['u1', 'u2'], updatedAt: 't' });
  });

  it('visão geral devolve contributors (inclui itens, fotos e áudios) e updatedAt', () => {
    const move = { id: 'm', name: 'M', members: [], memberProfiles: {}, createdBy: 'a', lastBoxSequence: 1, boxSequences: { CX: 1, CR: 0, CI: 0 } } as Move;
    const box = toBox({ code: 'CX-001', createdBy: 'a', updatedAt: 't1' });
    const audio = { uploadedBy: 'c', transcript: 'x' } as never;
    const overview = buildMoveOverview(move, [{ box, items: [{ item: { id: 'i', name: 'n', quantity: 1, description: '', photoCount: 0, createdAt: '', updatedAt: '', updatedBy: 'b' }, photos: [] }], photos: [], audios: [audio] }], { exists: false, data: undefined }, undefined);
    expect(overview.boxes[0]).toMatchObject({ contributors: ['a', 'b', 'c'], updatedAt: 't1' });
  });
});
