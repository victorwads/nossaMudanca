import type { EmbeddingEntry, EmbeddingEntity } from './embeddingIndex';

/** Reduz o vetor às primeiras `dims` posições (MRL) e normaliza (norma 1). */
export function truncateAndNormalize(vector: ArrayLike<number>, dims: number): number[] {
  const size = Math.min(dims, vector.length);
  const out = new Array<number>(size);
  let norm = 0;
  for (let index = 0; index < size; index += 1) {
    const value = vector[index] ?? 0;
    out[index] = value;
    norm += value * value;
  }
  norm = Math.sqrt(norm);
  if (norm === 0) return out;
  return out.map((value) => value / norm);
}

/** Similaridade de cosseno (0 quando algum vetor é nulo ou as dimensões diferem). */
export function cosineSimilarity(a: ArrayLike<number>, b: ArrayLike<number>): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let index = 0; index < a.length; index += 1) {
    const x = a[index] ?? 0;
    const y = b[index] ?? 0;
    dot += x * y;
    normA += x * x;
    normB += y * y;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / Math.sqrt(normA * normB);
}

export interface SemanticHit {
  key: string;
  entity: EmbeddingEntity;
  id: string;
  boxCode: string;
  itemId: string | null;
  /** Trecho que mais se parece com a consulta. */
  text: string;
  score: number;
}

export interface RankOptions {
  limit?: number;
  /** Ausente = só entidades das caixas (comportamento original). */
  scope?: 'boxes' | 'furniture';
  /** Abaixo disso o resultado não é mostrado (EmbeddingGemma: ~0,3 = pouco relacionado). */
  minScore?: number;
}

/**
 * Ordena os vetores pela similaridade com a consulta. Cada entidade aparece uma vez, com o
 * melhor trecho; vetores de outro modelo/dimensão são ignorados.
 */
export function rankBySimilarity(
  query: readonly number[],
  entries: Iterable<EmbeddingEntry>,
  model: { id: string; dims: number },
  { limit = 8, minScore = 0.3, scope = 'boxes' }: RankOptions = {},
): SemanticHit[] {
  const best = new Map<string, SemanticHit>();
  for (const entry of entries) {
    if ((entry.entity === 'furniture') !== (scope === 'furniture')) continue;
    if (entry.model !== model.id || entry.dims !== model.dims) continue;
    const score = cosineSimilarity(query, entry.vector);
    if (!Number.isFinite(score) || score < minScore) continue;
    const entity = `${entry.entity}__${entry.id}`;
    const current = best.get(entity);
    if (current && current.score >= score) continue;
    best.set(entity, {
      key: entry.key,
      entity: entry.entity,
      id: entry.id,
      boxCode: entry.boxCode,
      itemId: entry.itemId,
      text: entry.text,
      score,
    });
  }
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}
