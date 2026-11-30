import { EMBEDDING_MODEL, queryInput, truncateAndNormalize, type QueryEmbedder } from '@nossa-mudanca/app-tools';
import type { PreTrainedModel, PreTrainedTokenizer, Tensor } from '@huggingface/transformers';
import { logger } from 'firebase-functions';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

interface Loaded { tokenizer: PreTrainedTokenizer; model: PreTrainedModel }
let loading: Promise<Loaded> | undefined;
let retryAfter = 0;
const SEARCH_DEADLINE_MS = 45_000;

async function load(): Promise<Loaded> {
  const { AutoModel, AutoTokenizer, env } = await import('@huggingface/transformers');
  env.allowLocalModels = false;
  env.useFSCache = true;
  env.cacheDir = join(tmpdir(), 'nossa-mudanca-embeddings');
  const tokenizer = await AutoTokenizer.from_pretrained(EMBEDDING_MODEL.repository);
  const model = await AutoModel.from_pretrained(EMBEDDING_MODEL.repository, {
    dtype: EMBEDDING_MODEL.dtype, device: 'cpu',
  });
  return { tokenizer, model };
}

function ensureLoaded(): Promise<Loaded> {
  if (Date.now() < retryAfter) return Promise.reject(new Error('Embedding model cooling down'));
  loading ??= load().catch((error: unknown) => {
    loading = undefined;
    retryAfter = Date.now() + 60_000;
    logger.warn('Unable to load MCP query embedding model', { error: String(error) });
    throw error;
  });
  return loading;
}

async function infer(query: string): Promise<number[]> {
  const { tokenizer, model } = await ensureLoaded();
  const encoded = tokenizer([queryInput(query)], {
    padding: true, truncation: true, max_length: EMBEDDING_MODEL.maxTokens,
  });
  const output = await model(encoded) as { sentence_embedding: Tensor };
  try {
    const [row] = output.sentence_embedding.tolist() as number[][];
    if (!row) throw new Error('No query embedding returned');
    return truncateAndNormalize(row, EMBEDDING_MODEL.dims);
  } finally {
    for (const tensor of Object.values(output)) tensor.dispose();
    for (const tensor of Object.values(encoded)) tensor.dispose();
  }
}

/** Shares one lazy model/session per warm instance; only public model assets are downloaded. */
export const embedServerQuery: QueryEmbedder = async (query) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      infer(query),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Embedding deadline exceeded')), SEARCH_DEADLINE_MS);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
};
