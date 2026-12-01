import { describe, expect, it } from 'vitest';
import type { EmbeddingEntry, EmbeddingSource } from './embeddingIndex';
import type { ModelState } from '../services/embeddingClient';
import { createIndexQueue, type IndexStatus } from '../services/indexQueue';
import { IDLE_STATUS } from '../context/embeddingsContext';
import { searchRing } from './searchRing';

const idle: ModelState = { status: 'idle' };
const source = (id: string, text: string): EmbeddingSource => ({
  entity: 'item',
  id,
  path: `moves/m/boxes/CX-001/items/${id}`,
  boxCode: 'CX-001',
  itemId: id,
  text,
});

async function boot(sources: EmbeddingSource[], index: Map<string, EmbeddingEntry>) {
  const statuses: IndexStatus[] = [];
  const queue = createIndexQueue(
    {
      readSources: () => Promise.resolve({ sources, complete: true }),
      index: () => index,
      embedDocuments: (texts) =>
        Promise.resolve({ vectors: texts.map(() => [1, 0, 0]), tokens: texts.length }),
      save: (entries) => {
        for (const entry of entries) index.set(entry.key, entry);
        return Promise.resolve();
      },
      remove: () => Promise.resolve(),
      recordUsage: () => undefined,
      now: () => '2026-12-01T00:00:00.000Z',
      yieldToIdle: () => Promise.resolve(),
    },
    { id: 'mock', dims: 3 },
    (status) => statuses.push(status),
  );
  await queue.run();
  return statuses;
}

describe('anel de indexação do cabeçalho', () => {
  it('boot sem pendências, com o modelo abrindo do cache, nunca emite estado visível', async () => {
    const sources = [source('a', 'cabo hdmi'), source('b', 'panela')];
    const index = new Map<string, EmbeddingEntry>();
    await boot(sources, index); // indexa uma vez; o índice fica completo
    const statuses = await boot(sources, index); // novo boot: réplica e índice já em dia
    const visible = [IDLE_STATUS, ...statuses].flatMap((status) =>
      [null, true, false].flatMap((modelCached) =>
        [
          idle,
          { status: 'ready', device: 'wasm' } as const,
          ...(modelCached === false
            ? []
            : [
                { status: 'loading', loaded: 0, total: 0 } as const,
                { status: 'loading', loaded: 50, total: 100 } as const,
              ]),
        ].map((model) => searchRing({ active: true, model, status, modelCached })),
      ),
    );
    expect(statuses.length).toBeGreaterThan(0);
    expect(visible.filter(Boolean)).toEqual([]);
  });

  it('mostra o download real do modelo (não estava no cache)', () => {
    expect(
      searchRing({
        active: true,
        model: { status: 'loading', loaded: 10, total: 100 },
        status: IDLE_STATUS,
        modelCached: false,
      }),
    ).toEqual({ kind: 'download', loaded: 10, total: 100 });
  });

  it('abrir o modelo do cache ou aguardar a verificação não mostra nada', () => {
    for (const modelCached of [true, null])
      expect(
        searchRing({
          active: true,
          model: { status: 'loading', loaded: 10, total: 100 },
          status: IDLE_STATUS,
          modelCached,
        }),
      ).toBeNull();
  });

  it('mostra quando há trecho realmente pendente (hash diferente ou sem vetor)', async () => {
    const index = new Map<string, EmbeddingEntry>();
    const sources = [source('a', 'cabo hdmi')];
    await boot(sources, index);
    const changed = [source('a', 'cabo hdmi 2 m'), source('b', 'panela')];
    const statuses = await boot(changed, index);
    const rings = statuses.map((status) =>
      searchRing({ active: true, model: idle, status, modelCached: true }),
    );
    expect(rings).toContainEqual({ kind: 'indexing', indexed: 0, total: 2 });
    expect(rings.at(-1)).toBeNull();
  });

  it('inativo nunca mostra', () => {
    expect(
      searchRing({
        active: false,
        model: { status: 'loading', loaded: 1, total: 2 },
        status: { ...IDLE_STATUS, total: 3 },
        modelCached: false,
      }),
    ).toBeNull();
  });
});
