import { EMBEDDING_MODEL, documentInput, queryInput } from '../models/embeddingModel';
import type { EmbeddingDevice, WorkerRequest, WorkerResponse } from './embeddingProtocol';
import type { EmbedResult } from './indexQueue';

export type ModelState =
  | { status: 'idle' }
  | { status: 'loading'; loaded: number; total: number }
  | { status: 'ready'; device: EmbeddingDevice }
  | { status: 'error' };

export interface EmbeddingClient {
  /** Baixa (1ª vez) ou abre do cache o modelo no worker. */
  load(): Promise<EmbeddingDevice>;
  embedDocuments(texts: string[]): Promise<EmbedResult>;
  embedQuery(query: string): Promise<{ vector: number[]; tokens: number }>;
  dispose(): void;
}

type WithoutId<T> = T extends unknown ? Omit<T, 'id'> : never;

interface Pending {
  resolve: (response: WorkerResponse) => void;
  reject: (error: Error) => void;
}

/** Cliente do worker do modelo (um por sessão com a busca ligada). */
export function createEmbeddingClient(onState: (state: ModelState) => void): EmbeddingClient {
  let worker: Worker | null = null;
  let nextId = 1;
  let loaded: Promise<EmbeddingDevice> | null = null;
  const pending = new Map<number, Pending>();

  function ensureWorker(): Worker {
    if (worker) return worker;
    const created = new Worker(new URL('./embedding.worker.ts', import.meta.url), {
      type: 'module',
    });
    created.addEventListener('message', (event: MessageEvent<WorkerResponse>) => {
      const response = event.data;
      if (response.type === 'progress') {
        onState({ status: 'loading', loaded: response.loaded, total: response.total });
        return;
      }
      const waiting = pending.get(response.id);
      if (!waiting) return;
      pending.delete(response.id);
      if (response.type === 'failed') waiting.reject(new Error(response.message));
      else waiting.resolve(response);
    });
    created.addEventListener('error', () => {
      created.terminate();
      worker = null;
      loaded = null;
      for (const waiting of pending.values()) waiting.reject(new Error('worker error'));
      pending.clear();
      onState({ status: 'error' });
    });
    worker = created;
    return created;
  }

  function request(message: WithoutId<WorkerRequest>): Promise<WorkerResponse> {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ensureWorker().postMessage({ ...message, id });
    });
  }

  function load(): Promise<EmbeddingDevice> {
    if (loaded) return loaded;
    onState({ status: 'loading', loaded: 0, total: 0 });
    loaded = request({ type: 'load' }).then(
      (response) => {
        const device = response.type === 'loaded' ? response.device : 'wasm';
        onState({ status: 'ready', device });
        return device;
      },
      (error: unknown) => {
        loaded = null;
        onState({ status: 'error' });
        throw error;
      },
    );
    return loaded;
  }

  async function embed(inputs: string[]): Promise<EmbedResult> {
    await load();
    const response = await request({ type: 'embed', inputs });
    if (response.type !== 'embedded') throw new Error('unexpected response');
    return { vectors: response.vectors, tokens: response.tokens };
  }

  return {
    load,
    embedDocuments: (texts) => embed(texts.map(documentInput)),
    embedQuery: async (query) => {
      const { vectors, tokens } = await embed([queryInput(query)]);
      const vector = vectors[0];
      if (!vector) throw new Error('empty embedding');
      return { vector, tokens };
    },
    dispose: () => {
      worker?.terminate();
      worker = null;
      loaded = null;
      for (const waiting of pending.values()) waiting.reject(new Error('disposed'));
      pending.clear();
    },
  };
}

/** Cache Storage usado pelo transformers.js (modelo, tokenizer e runtime WASM). */
const MODEL_CACHE = 'transformers-cache';

/** O modelo já está neste aparelho? (sem baixar nada). */
export const modelCache = {
  isCached: async (): Promise<boolean> => {
    if (!('caches' in globalThis)) return false;
    try {
      if (!(await caches.has(MODEL_CACHE))) return false;
      const cache = await caches.open(MODEL_CACHE);
      const keys = await cache.keys();
      const weights = `model_${EMBEDDING_MODEL.dtype}.onnx_data`;
      return keys.some(
        (request) =>
          request.url.includes(EMBEDDING_MODEL.repository) && request.url.endsWith(weights),
      );
    } catch {
      return false;
    }
  },
  /** Apaga o modelo baixado (volta a pedir confirmação antes de baixar). */
  clear: async (): Promise<void> => {
    if ('caches' in globalThis) await caches.delete(MODEL_CACHE);
  },
};
