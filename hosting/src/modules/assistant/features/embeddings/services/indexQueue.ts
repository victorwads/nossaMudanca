import {
  planIndex,
  toChunks,
  type EmbeddingChunk,
  type EmbeddingEntry,
  type EmbeddingModelRef,
  type EmbeddingSource,
} from '../models/embeddingIndex';

export type IndexPhase = 'idle' | 'scanning' | 'indexing' | 'paused' | 'error';

export interface IndexStatus {
  phase: IndexPhase;
  /** Trechos que devem existir no índice. */
  total: number;
  /** Trechos com vetor atualizado. */
  indexed: number;
  /** Trecho sendo processado agora (ex.: "CX-003"). */
  current: string | null;
  lastRunAt: string | null;
  /** Códigos das caixas com trechos ainda sem vetor (sem móveis do plano), em ordem estável. */
  pendingBoxes: string[];
}

export interface EmbedResult {
  vectors: number[][];
  /** Tokens realmente enviados ao modelo (para o consumo). */
  tokens: number;
}

/** Dependências da fila (Firestore, worker do modelo, consumo): trocadas por mocks nos testes. */
export interface IndexQueueDeps {
  /** Lê a réplica local; só uma visão completa permite apagar órfãos. */
  readSources(): Promise<{ sources: EmbeddingSource[]; complete: boolean }>;
  /** Índice atual (snapshot em memória). */
  index(): ReadonlyMap<string, EmbeddingEntry>;
  embedDocuments(texts: string[]): Promise<EmbedResult>;
  save(entries: EmbeddingEntry[]): Promise<void>;
  remove(keys: string[]): Promise<void>;
  recordUsage(usage: { requests: number; tokens: number }): void;
  now(): string;
  /** Devolve o controle ao navegador entre lotes (requestIdleCallback). */
  yieldToIdle(): Promise<void>;
}

export interface IndexQueue {
  /** Compara entidades e índice e processa o que falta (não roda duas vezes em paralelo). */
  run(): Promise<void>;
  pause(): void;
  resume(options?: { schedule?: boolean }): void;
  /** Embeda tudo de novo, mesmo o que já está atualizado. */
  reindexAll(): Promise<void>;
  status(): IndexStatus;
  /** Interrompe após o lote atual (ao desligar a busca ou trocar de mudança). */
  stop(): void;
}

/** Trechos por chamada ao modelo: pequeno para pausar rápido e não travar aparelhos fracos. */
export const INDEX_BATCH_SIZE = 4;

/** Caixas distintas que ainda esperam o modelo, na ordem em que a fila as processa. */
export function pendingBoxCodes(chunks: readonly EmbeddingChunk[]): string[] {
  return [...new Set(chunks.flatMap(({ boxCode }) => (boxCode ? [boxCode] : [])))];
}

const label = (chunk: EmbeddingChunk) =>
  chunk.entity === 'box' ? chunk.boxCode : `${chunk.boxCode} · ${chunk.entity}`;

export function createIndexQueue(
  deps: IndexQueueDeps,
  model: EmbeddingModelRef,
  onStatus: (status: IndexStatus) => void,
  options: { paused?: boolean; batchSize?: number } = {},
): IndexQueue {
  const batchSize = options.batchSize ?? INDEX_BATCH_SIZE;
  let paused = options.paused ?? false;
  let stopped = false;
  let running: Promise<void> | null = null;
  let rerun = false;
  let forceAll = false;
  const force = new Set<string>();
  // Lidos por função: mudam durante os await (pause/stop vindos da tela).
  const isStopped = () => stopped;
  const isPaused = () => paused;
  let state: IndexStatus = {
    phase: paused ? 'paused' : 'idle',
    total: 0,
    indexed: 0,
    current: null,
    lastRunAt: null,
    pendingBoxes: [],
  };
  const emit = (patch: Partial<IndexStatus>) => {
    state = { ...state, ...patch };
    onStatus(state);
  };

  async function process(): Promise<void> {
    emit({ phase: 'scanning', current: null });
    const { sources, complete } = await deps.readSources();
    if (isStopped()) return;
    const chunks = toChunks(sources, model);
    const live = new Set(chunks.map((chunk) => chunk.key));
    if (forceAll) {
      for (const key of live) force.add(key);
      forceAll = false;
    }
    // Não descarte pedidos de reindexação quando o cache pode estar incompleto.
    if (complete) for (const key of force) if (!live.has(key)) force.delete(key);
    const plan = planIndex(chunks, deps.index(), { force, removeOrphans: complete });
    if (!isPaused() && plan.orphans.length > 0) await deps.remove(plan.orphans);
    if (!isPaused() && plan.relocate.length > 0) {
      const updatedAt = deps.now();
      await deps.save(
        plan.relocate.map(({ chunk, vector }) => ({
          ...chunk,
          model: model.id,
          dims: model.dims,
          vector,
          updatedAt,
        })),
      );
    }
    let indexed = plan.indexed;
    emit({ total: plan.total, indexed, pendingBoxes: pendingBoxCodes(plan.pending) });
    for (let start = 0; start < plan.pending.length; start += batchSize) {
      if (isStopped()) return;
      if (isPaused()) {
        emit({ phase: 'paused', current: null });
        return;
      }
      const batch = plan.pending.slice(start, start + batchSize);
      emit({ phase: 'indexing', current: batch[0] ? label(batch[0]) : null });
      const { vectors, tokens } = await deps.embedDocuments(batch.map((chunk) => chunk.text));
      if (isStopped()) return;
      const updatedAt = deps.now();
      const entries = batch.map((chunk, index) => {
        const vector = vectors[index];
        if (vector?.length !== model.dims) throw new Error('invalid embedding batch');
        return { ...chunk, model: model.id, dims: model.dims, vector, updatedAt };
      });
      await deps.save(entries);
      if (isStopped()) return;
      deps.recordUsage({ requests: entries.length, tokens });
      for (const chunk of batch) force.delete(chunk.key);
      indexed += entries.length;
      emit({ indexed, pendingBoxes: pendingBoxCodes(plan.pending.slice(start + batchSize)) });
      await deps.yieldToIdle();
    }
  }

  function run(): Promise<void> {
    if (stopped) return Promise.resolve();
    if (running) {
      rerun = true;
      return running;
    }
    running = (async () => {
      try {
        await process();
        if (!isStopped())
          emit({ phase: isPaused() ? 'paused' : 'idle', current: null, lastRunAt: deps.now() });
      } catch {
        if (!isStopped()) emit({ phase: 'error', current: null });
      } finally {
        running = null;
      }
      const next = rerun;
      rerun = false;
      if (next && !isStopped()) await run();
    })();
    return running;
  }

  return {
    run,
    pause: () => {
      paused = true;
      if (!running) emit({ phase: 'paused', current: null });
    },
    resume: ({ schedule = true } = {}) => {
      paused = false;
      emit({ phase: 'idle' });
      if (schedule) void run();
    },
    reindexAll: () => {
      forceAll = true;
      return run();
    },
    status: () => state,
    stop: () => {
      stopped = true;
    },
  };
}
