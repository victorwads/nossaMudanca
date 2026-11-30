import type { EmbeddingEntry, EmbeddingEntity } from './embeddingIndex';

import { cosineSimilarity } from '@nossa-mudanca/app-tools';
export { cosineSimilarity, truncateAndNormalize } from '@nossa-mudanca/app-tools';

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
