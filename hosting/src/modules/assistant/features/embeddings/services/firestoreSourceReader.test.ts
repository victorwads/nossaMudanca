import { describe, expect, it } from 'vitest';
import { toChunks } from '../models/embeddingIndex';
import { furnitureSources } from './firestoreSourceReader';

describe('móveis no índice', () => {
  const path = 'moves/test/plans/apartment';
  const sofa = {
    id: 'sala/sofa',
    name: 'Sofá',
    kind: 'furniture',
    roomId: 'sala',
    w: 2.25,
    d: 0.9,
    h: 0.85,
    modelId: 'sofa',
    goesInTruck: true,
  };
  const plan = {
    rooms: [{ id: 'sala', name: 'Sala de estar' }],
    furniture: [sofa, { ...sofa, id: 'deleted', deletedAt: 'now' }],
  };
  it('inclui só móveis vivos e usa nome do cômodo, medidas, tipo, transporte e modelo', () => {
    const sources = furnitureSources(path, plan);
    expect(sources).toEqual([
      {
        path,
        id: sofa.id,
        entity: 'furniture',
        boxCode: '',
        itemId: null,
        text: 'Sofá · Tipo: móvel furniture · Dimensões: 225 × 90 × 85 cm · Cômodo: Sala de estar · Transporte: caminhão / truck · Modelo: sofa',
      },
    ]);
    expect(toChunks(sources, { id: 'm', dims: 2 })[0]?.key).toBe('furniture__sala%2Fsofa__0');
    expect(furnitureSources(path, undefined)).toEqual([]);
  });
  it('altera o hash quando o cômodo é renomeado', () => {
    const hash = (data: typeof plan) =>
      toChunks(furnitureSources(path, data), { id: 'm', dims: 2 })[0]?.textHash;
    expect(hash(plan)).not.toBe(hash({ ...plan, rooms: [{ id: 'sala', name: 'Escritório' }] }));
  });
});
