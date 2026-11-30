import { describe, expect, it } from 'vitest';
import type { EmbeddingEntry } from './embeddingIndex';
import { cosineSimilarity, rankBySimilarity, truncateAndNormalize } from './similarity';

const model = { id: 'm', dims: 2 };
const entry = (key: string, vector: number[], patch: Partial<EmbeddingEntry> = {}) => {
  const [entity = 'box', id = '', chunk = '0'] = key.split('__');
  return {
    key,
    entity,
    id,
    path: '',
    boxCode: 'CX-001',
    itemId: null,
    chunk: Number(chunk),
    text: key,
    textHash: '',
    model: 'm',
    dims: 2,
    vector,
    updatedAt: '',
    ...patch,
  } as EmbeddingEntry;
};

describe('similaridade', () => {
  it('MRL: corta e renormaliza', () => {
    const vector = truncateAndNormalize([3, 4, 12], 2);
    expect(vector[0]).toBeCloseTo(0.6);
    expect(vector[1]).toBeCloseTo(0.8);
    expect(truncateAndNormalize([0, 0], 2)).toEqual([0, 0]);
  });

  it('cosseno: iguais = 1, ortogonais = 0, dimensões diferentes = 0', () => {
    expect(cosineSimilarity([1, 2], [2, 4])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBe(0);
    expect(cosineSimilarity([1, 0], [1, 0, 0])).toBe(0);
  });

  it('móveis não ocupam vagas das caixas no ranking e vice-versa', () => {
    const entries = [entry('furniture__sofa__0', [1, 0]), entry('box__c__0', [0.8, 0.6])];
    expect(rankBySimilarity([1, 0], entries, model, { limit: 1 })[0]?.id).toBe('c');
    expect(rankBySimilarity([1, 0], entries, model, { scope: 'furniture' })[0]?.id).toBe('sofa');
  });

  it('ordena, aplica o corte, mostra cada entidade uma vez e ignora outro modelo', () => {
    const hits = rankBySimilarity(
      [1, 0],
      [
        entry('item__a__0', [0.8, 0.6]),
        entry('item__a__1', [1, 0]),
        entry('photo__b__0', [0.6, 0.8]),
        entry('audio__c__0', [0, 1]),
        entry('box__d__0', [1, 0], { model: 'outro' }),
      ],
      model,
      { minScore: 0.5 },
    );
    expect(hits.map((hit) => [hit.key, Number(hit.score.toFixed(2))])).toEqual([
      ['item__a__1', 1],
      ['photo__b__0', 0.6],
    ]);
  });
});
