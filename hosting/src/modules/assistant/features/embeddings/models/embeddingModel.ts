/**
 * Modelo aberto de embeddings que roda no aparelho (docs/data-model.md, "Embeddings no aparelho").
 * Trocar de modelo ou de dimensão muda o textHash de todos os trechos: o índice é refeito.
 */
export const EMBEDDING_MODEL = {
  /** Repositório ONNX no Hugging Face (transformers.js). */
  repository: 'onnx-community/embeddinggemma-300m-ONNX',
  /** Identificador gravado no índice e no consumo (sem barras: vira parte do ID do documento). */
  id: 'embeddinggemma-300m',
  /** Quantização 4 bits: ~197 MB de pesos + tokenizer; EmbeddingGemma não aceita fp16. */
  dtype: 'q4',
  /** Dimensão reduzida por MRL (768 → 512), renormalizada. */
  dims: 512,
  /** Contexto máximo do modelo, em tokens. */
  maxTokens: 2048,
  /** Tamanho aproximado do download (pesos + tokenizer), mostrado antes de baixar. */
  downloadMegabytes: 230,
} as const;

/** Provedor gravado no consumo para o modelo que roda no próprio aparelho. */
export const LOCAL_PROVIDER = 'local';

/** Prefixos de tarefa do EmbeddingGemma: documentos indexados e consultas de busca. */
export const documentInput = (text: string): string => `title: none | text: ${text}`;
export const queryInput = (query: string): string => `task: search result | query: ${query}`;
