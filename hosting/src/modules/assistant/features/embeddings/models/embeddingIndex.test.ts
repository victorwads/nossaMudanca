import { describe, expect, it } from 'vitest';
import {
  audioText,
  boxText,
  itemText,
  photoText,
  planIndex,
  toChunks,
  type EmbeddingEntry,
  type EmbeddingSource,
} from './embeddingIndex';

const model = { id: 'embeddinggemma-300m', dims: 512 };
const box = (code: string, text: string): EmbeddingSource => ({
  entity: 'box',
  id: code,
  path: `moves/m/boxes/${code}`,
  boxCode: code,
  itemId: null,
  text,
});
const entryOf = (source: EmbeddingSource, patch: Partial<EmbeddingEntry> = {}) => {
  const [chunk] = toChunks([source], model);
  return {
    ...chunk!,
    model: model.id,
    dims: model.dims,
    vector: [1, 0],
    updatedAt: '2026-01-01',
    ...patch,
  } satisfies EmbeddingEntry;
};

describe('textos das entidades', () => {
  it('monta caixa, item, foto e áudio sem partes vazias', () => {
    expect(
      boxText({ code: 'CX-003', name: 'Escritório', category: '', fragileNote: 'vidro' }),
    ).toBe('CX-003 · Escritório · vidro');
    expect(itemText({ name: 'Cabo HDMI', quantity: 2, description: 'preto' })).toBe(
      '2 × Cabo HDMI. preto',
    );
    expect(itemText({ name: 'Panela', quantity: 1 })).toBe('Panela');
    expect(photoText({ description: 'Caixa aberta', extractedText: 'FRÁGIL' })).toBe(
      'Caixa aberta\nFRÁGIL',
    );
    expect(photoText({ description: null, extractedText: '' })).toBe('');
    expect(audioText({ transcript: '  livros da sala ' })).toBe('livros da sala');
  });
});

describe('edição de detalhes de caixa fechada', () => {
  it('mudar nome, categoria ou observação frágil reprocessa o vetor da caixa', () => {
    const before = { code: 'CX-007', name: 'Livros', category: 'Sala', fragileNote: '' };
    const indexed = entryOf(box('CX-007', boxText(before)));
    const index = new Map([[indexed.key, indexed]]);
    const plan = (patch: Partial<typeof before>) =>
      planIndex(toChunks([box('CX-007', boxText({ ...before, ...patch }))], model), index, {
        removeOrphans: true,
      });
    expect(plan({}).pending).toHaveLength(0);
    expect(plan({ name: 'Livros de arte' }).pending).toHaveLength(1);
    expect(plan({ category: 'Escritório' }).pending).toHaveLength(1);
    expect(plan({ fragileNote: 'Contém vidro' }).pending).toHaveLength(1);
  });
});

describe('toChunks', () => {
  it('gera chave {entity}__{id}__{chunk} e ignora entidades sem texto', () => {
    const chunks = toChunks(
      [box('CX-001', 'Cozinha'), { ...box('CX-002', ''), entity: 'photo' }],
      model,
    );
    expect(chunks.map((chunk) => chunk.key)).toEqual(['box__CX-001__0']);
  });

  it('o hash muda com o texto e com o modelo', () => {
    const [a] = toChunks([box('CX-001', 'Cozinha')], model);
    const [b] = toChunks([box('CX-001', 'Cozinha 2')], model);
    const [c] = toChunks([box('CX-001', 'Cozinha')], { ...model, dims: 256 });
    expect(a!.textHash).not.toBe(b!.textHash);
    expect(a!.textHash).not.toBe(c!.textHash);
  });
});

describe('planIndex', () => {
  it('pendente = faltando ou texto mudou; atualizado não volta para a fila', () => {
    const sources = [box('CX-001', 'Cozinha'), box('CX-002', 'Sala'), box('CX-003', 'Quarto')];
    const index = new Map([
      ['box__CX-001__0', entryOf(sources[0]!)],
      ['box__CX-002__0', entryOf(box('CX-002', 'Sala antiga'))],
    ]);
    const plan = planIndex(toChunks(sources, model), index, { removeOrphans: true });
    expect(plan.pending.map((chunk) => chunk.key)).toEqual(['box__CX-002__0', 'box__CX-003__0']);
    expect(plan.total).toBe(3);
    expect(plan.indexed).toBe(1);
  });

  it('remove órfãos só quando a leitura foi completa', () => {
    const index = new Map([['box__CX-009__0', entryOf(box('CX-009', 'Removida'))]]);
    const chunks = toChunks([box('CX-001', 'Cozinha')], model);
    expect(planIndex(chunks, index, { removeOrphans: true }).orphans).toEqual(['box__CX-009__0']);
    expect(planIndex(chunks, index, { removeOrphans: false }).orphans).toEqual([]);
  });

  it('mesmo texto em outro caminho só regrava com o vetor existente', () => {
    const old = { ...box('CX-001', 'Cozinha'), entity: 'item' as const, id: 'i1', itemId: 'i1' };
    const moved = { ...old, path: 'moves/m/boxes/CI-001/items/i1', boxCode: 'CI-001' };
    const index = new Map([['item__i1__0', entryOf(old, { vector: [0.5, 0.5] })]]);
    const plan = planIndex(toChunks([moved], model), index, { removeOrphans: true });
    expect(plan.pending).toEqual([]);
    expect(plan.relocate).toHaveLength(1);
    expect(plan.relocate[0]!.vector).toEqual([0.5, 0.5]);
    expect(plan.relocate[0]!.chunk.boxCode).toBe('CI-001');
  });

  it('forçar reindexa mesmo com hash igual', () => {
    const source = box('CX-001', 'Cozinha');
    const index = new Map([['box__CX-001__0', entryOf(source)]]);
    const plan = planIndex(toChunks([source], model), index, {
      removeOrphans: true,
      force: new Set(['box__CX-001__0']),
    });
    expect(plan.pending).toHaveLength(1);
  });
});
