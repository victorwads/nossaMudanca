import { useEffect, useState } from 'react';
import { useEmbeddings } from '../context/embeddingsContext';
import type { RankOptions, SemanticHit } from '../models/similarity';

export type SemanticSearchStatus = 'idle' | 'searching' | 'ready' | 'error';

export interface SemanticSearch {
  /** Há índice e a busca no aparelho está ligada: a seção aparece. */
  available: boolean;
  status: SemanticSearchStatus;
  /** O modelo ainda está abrindo/baixando (a 1ª busca demora mais). */
  loadingModel: boolean;
  hits: SemanticHit[];
}

/** Consultas mais curtas que isso não têm significado suficiente. */
const MIN_QUERY_LENGTH = 3;
const DEBOUNCE_MS = 350;

interface Result {
  query: string;
  status: 'ready' | 'error';
  hits: SemanticHit[];
}

/** Busca por significado sobre o índice local (funciona offline com o modelo em cache). */
export function useSemanticSearch(
  query: string,
  scope: RankOptions['scope'] = 'boxes',
): SemanticSearch {
  const embeddings = useEmbeddings();
  const trimmed = query.trim();
  const available = embeddings.active && embeddings.indexSize > 0;
  const enabled = available && trimmed.length >= MIN_QUERY_LENGTH;
  const [result, setResult] = useState<Result | null>(null);
  const { search } = embeddings;

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    const timer = window.setTimeout(() => {
      search(trimmed, scope).then(
        (hits) => {
          if (current) setResult({ query: trimmed, status: 'ready', hits });
        },
        () => {
          if (current) setResult({ query: trimmed, status: 'error', hits: [] });
        },
      );
    }, DEBOUNCE_MS);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [enabled, trimmed, search, scope]);

  const fresh = enabled && result?.query === trimmed ? result : null;
  return {
    available: enabled,
    status: !enabled ? 'idle' : fresh ? fresh.status : 'searching',
    loadingModel: embeddings.model.status === 'loading',
    hits: fresh?.hits ?? [],
  };
}
