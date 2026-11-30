/// <reference lib="webworker" />
/**
 * Worker do modelo de embeddings (EmbeddingGemma 300M via transformers.js). Baixa uma vez e
 * guarda no Cache Storage do navegador ('transformers-cache'); tenta WebGPU e cai para WASM.
 * Recebe textos já com o prefixo de tarefa e devolve vetores MRL (512) normalizados.
 */
import {
  AutoModel,
  AutoTokenizer,
  env,
  type PreTrainedModel,
  type PreTrainedTokenizer,
  type ProgressInfo,
  type Tensor,
} from '@huggingface/transformers';
import { EMBEDDING_MODEL } from '../models/embeddingModel';
import { truncateAndNormalize } from '../models/similarity';
import type { EmbeddingDevice, WorkerRequest, WorkerResponse } from './embeddingProtocol';

declare const self: DedicatedWorkerGlobalScope;

env.allowLocalModels = false;
env.useBrowserCache = true;

interface Loaded {
  tokenizer: PreTrainedTokenizer;
  model: PreTrainedModel;
  device: EmbeddingDevice;
}

let loading: Promise<Loaded> | null = null;

const post = (message: WorkerResponse) => {
  self.postMessage(message);
};

function onProgress(info: ProgressInfo) {
  if (info.status === 'progress_total')
    post({ type: 'progress', loaded: info.loaded, total: info.total });
}

async function hasWebGpu(): Promise<boolean> {
  // WebGPU pode faltar em runtime, mesmo quando os tipos ambientes o declaram obrigatório.
  const { gpu } = navigator as Omit<typeof navigator, 'gpu'> & {
    gpu?: { requestAdapter(): Promise<unknown> };
  };
  if (!gpu) return false;
  try {
    return (await gpu.requestAdapter()) !== null;
  } catch {
    return false;
  }
}

async function load(): Promise<Loaded> {
  const tokenizer = await AutoTokenizer.from_pretrained(EMBEDDING_MODEL.repository, {
    progress_callback: onProgress,
  });
  const devices: EmbeddingDevice[] = (await hasWebGpu()) ? ['webgpu', 'wasm'] : ['wasm'];
  let lastError: unknown = null;
  for (const device of devices) {
    try {
      const model = await AutoModel.from_pretrained(EMBEDDING_MODEL.repository, {
        dtype: EMBEDDING_MODEL.dtype,
        device,
        progress_callback: onProgress,
      });
      return { tokenizer, model, device };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('model load failed');
}

function ensureLoaded(): Promise<Loaded> {
  loading ??= load().catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

async function embed(inputs: string[]): Promise<{ vectors: number[][]; tokens: number }> {
  const { tokenizer, model } = await ensureLoaded();
  const encoded = tokenizer(inputs, {
    padding: true,
    truncation: true,
    max_length: EMBEDDING_MODEL.maxTokens,
  }) as { attention_mask: Tensor };
  const output = (await model(encoded)) as { sentence_embedding: Tensor };
  const rows = output.sentence_embedding.tolist() as number[][];
  const mask = encoded.attention_mask.tolist() as (number | bigint)[][];
  const tokens = mask.reduce(
    (sum, row) => sum + row.reduce<number>((acc, value) => acc + Number(value), 0),
    0,
  );
  return { vectors: rows.map((row) => truncateAndNormalize(row, EMBEDDING_MODEL.dims)), tokens };
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

self.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  if (request.type === 'load') {
    ensureLoaded().then(
      ({ device }) => {
        post({ type: 'loaded', id: request.id, device });
      },
      (error: unknown) => {
        post({ type: 'failed', id: request.id, message: message(error) });
      },
    );
    return;
  }
  embed(request.inputs).then(
    ({ vectors, tokens }) => {
      post({ type: 'embedded', id: request.id, vectors, tokens });
    },
    (error: unknown) => {
      post({ type: 'failed', id: request.id, message: message(error) });
    },
  );
});
