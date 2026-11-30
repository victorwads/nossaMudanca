/** Mensagens entre a tela e o worker do modelo de embeddings. */
export type EmbeddingDevice = 'webgpu' | 'wasm';

export type WorkerRequest =
  { type: 'load'; id: number } | { type: 'embed'; id: number; inputs: string[] };

export type WorkerResponse =
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'loaded'; id: number; device: EmbeddingDevice }
  | { type: 'embedded'; id: number; vectors: number[][]; tokens: number }
  | { type: 'failed'; id: number; message: string };
