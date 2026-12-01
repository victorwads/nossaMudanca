import { describe, expect, it, vi } from 'vitest';
import type { EmbeddingEntry, EmbeddingSource } from '../models/embeddingIndex';
import { createIndexQueue, type IndexQueueDeps, type IndexStatus } from './indexQueue';

const model = { id: 'mock', dims: 3 };
const source = (id: string, text: string, entity: EmbeddingSource['entity'] = 'item') => ({
  entity,
  id,
  path: `moves/m/boxes/CX-001/items/${id}`,
  boxCode: 'CX-001',
  itemId: id,
  text,
});

/** Modelo falso: vetor determinístico pelo tamanho do texto; 1 token por palavra. */
function setup(
  sources: EmbeddingSource[],
  options: { complete?: boolean; batchSize?: number } = {},
) {
  const index = new Map<string, EmbeddingEntry>();
  const statuses: IndexStatus[] = [];
  const usage = { requests: 0, tokens: 0 };
  const embedDocuments = vi.fn((texts: string[]) =>
    Promise.resolve({
      vectors: texts.map((text) => [text.length, 1, 0]),
      tokens: texts.reduce((sum, text) => sum + text.split(' ').length, 0),
    }),
  );
  const remove = vi.fn((keys: string[]) => {
    for (const key of keys) index.delete(key);
    return Promise.resolve();
  });
  const deps: IndexQueueDeps = {
    readSources: () => Promise.resolve({ sources, complete: options.complete ?? true }),
    index: () => index,
    embedDocuments,
    remove,
    save: vi.fn((entries: EmbeddingEntry[]) => {
      for (const entry of entries) index.set(entry.key, entry);
      return Promise.resolve();
    }),
    recordUsage: ({ requests, tokens }) => {
      usage.requests += requests;
      usage.tokens += tokens;
    },
    now: () => '2026-12-01T00:00:00.000Z',
    yieldToIdle: () => Promise.resolve(),
  };
  const queue = createIndexQueue(deps, model, (status) => statuses.push(status), {
    batchSize: options.batchSize ?? 2,
  });
  const mocks = { embedDocuments, remove };
  return { queue, mocks, index, statuses, usage };
}

describe('fila de embeddings', () => {
  it('processa só o que falta, em lotes, registrando progresso e consumo', async () => {
    const { queue, mocks, index, statuses, usage } = setup([
      source('a', 'cabo hdmi'),
      source('b', 'panela de pressão'),
      source('c', 'livros'),
    ]);
    await queue.run();
    expect(mocks.embedDocuments).toHaveBeenCalledTimes(2);
    expect([...index.keys()].sort()).toEqual(['item__a__0', 'item__b__0', 'item__c__0']);
    expect(index.get('item__a__0')).toMatchObject({ model: 'mock', dims: 3, text: 'cabo hdmi' });
    expect(usage).toEqual({ requests: 3, tokens: 6 });
    expect(statuses.at(-1)).toMatchObject({ phase: 'idle', total: 3, indexed: 3 });
    expect(statuses.some((status) => status.phase === 'indexing')).toBe(true);

    // Nada mudou: a segunda passada não chama o modelo.
    await queue.run();
    expect(mocks.embedDocuments).toHaveBeenCalledTimes(2);
  });

  it('informa as caixas que ainda esperam o modelo, sem os móveis do plano', async () => {
    const { queue, statuses } = setup(
      [
        { ...source('a', 'cabo hdmi'), boxCode: 'CX-002' },
        { ...source('b', 'panela'), boxCode: 'CX-001' },
        { ...source('c', 'livros'), boxCode: 'CX-002' },
        { ...source('m', 'sofá', 'furniture'), boxCode: '' },
      ],
      { batchSize: 2 },
    );
    await queue.run();
    expect(statuses.find((status) => status.total === 4)?.pendingBoxes).toEqual([
      'CX-002',
      'CX-001',
    ]);
    expect(statuses.some((status) => status.pendingBoxes.join() === 'CX-002')).toBe(true);
    expect(statuses.at(-1)?.pendingBoxes).toEqual([]);
  });

  it('reprocessa texto alterado e apaga vetores órfãos', async () => {
    const sources = [source('a', 'cabo hdmi'), source('b', 'panela')];
    const { queue, mocks, index } = setup(sources);
    await queue.run();
    sources[0] = source('a', 'cabo hdmi 2 metros');
    sources.pop();
    await queue.run();
    expect(mocks.embedDocuments).toHaveBeenLastCalledWith(['cabo hdmi 2 metros']);
    expect([...index.keys()]).toEqual(['item__a__0']);
  });

  it('leitura incompleta (cache) não apaga nada', async () => {
    const { queue, mocks, index } = setup([], { complete: false });
    index.set('item__x__0', { key: 'item__x__0' } as EmbeddingEntry);
    await queue.run();
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(index.size).toBe(1);
  });

  it('pausa entre lotes e retoma de onde parou', async () => {
    const { queue, mocks, index, statuses } = setup(
      [source('a', 'um'), source('b', 'dois'), source('c', 'tres')],
      { batchSize: 1 },
    );
    mocks.embedDocuments.mockImplementationOnce((texts) => {
      queue.pause();
      return Promise.resolve({ vectors: texts.map(() => [1, 0, 0]), tokens: 1 });
    });
    await queue.run();
    expect(index.size).toBe(1);
    expect(statuses.at(-1)).toMatchObject({ phase: 'paused', indexed: 1, total: 3 });
    queue.resume();
    await vi.waitFor(() => {
      expect(index.size).toBe(3);
    });
    expect(queue.status()).toMatchObject({ phase: 'idle', indexed: 3 });
  });

  it('reindexar tudo embeda de novo o que já estava atualizado', async () => {
    const { queue, mocks } = setup([source('a', 'um'), source('b', 'dois')]);
    await queue.run();
    expect(mocks.embedDocuments).toHaveBeenCalledTimes(1);
    await queue.reindexAll();
    expect(mocks.embedDocuments).toHaveBeenCalledTimes(2);
    await queue.run();
    expect(mocks.embedDocuments).toHaveBeenCalledTimes(2);
  });

  it('chamadas simultâneas não rodam em paralelo e falha vira status de erro', async () => {
    const { queue, mocks, statuses } = setup([source('a', 'um')]);
    mocks.embedDocuments.mockRejectedValueOnce(new Error('sem memória'));
    await Promise.all([queue.run(), queue.run()]);
    expect(statuses.some((status) => status.phase === 'error')).toBe(true);
    // A segunda chamada virou uma nova passada após a primeira, que conseguiu indexar.
    expect(queue.status()).toMatchObject({ phase: 'idle', indexed: 1 });
  });
});
