import { createContext, useContext } from 'react';
import type { RankOptions, SemanticHit } from '../models/similarity';
import type { ModelState } from '../services/embeddingClient';
import type { IndexStatus } from '../services/indexQueue';

export interface EmbeddingsContextValue {
  /** IA e busca no aparelho ligadas, modelo aceito e mudança na nuvem. */
  active: boolean;
  status: IndexStatus;
  model: ModelState;
  /** O modelo já estava no aparelho antes de carregar? `null` = verificando. */
  modelCached: boolean | null;
  paused: boolean;
  pause: () => void;
  resume: () => void;
  reindexAll: () => void;
  /** Vetores no índice da mudança atual (de qualquer aparelho). */
  indexSize: number;
  /** Tamanho aproximado dos vetores em cache (bytes). */
  indexBytes: number;
  /** Busca por significado (embed da consulta no aparelho + cosseno local). */
  search: (query: string, scope?: RankOptions['scope']) => Promise<SemanticHit[]>;
}

export const IDLE_STATUS: IndexStatus = {
  phase: 'idle',
  total: 0,
  indexed: 0,
  current: null,
  lastRunAt: null,
  pendingBoxes: [],
};

export const EmbeddingsContext = createContext<EmbeddingsContextValue>({
  active: false,
  status: IDLE_STATUS,
  model: { status: 'idle' },
  modelCached: null,
  paused: false,
  pause: () => undefined,
  resume: () => undefined,
  reindexAll: () => undefined,
  indexSize: 0,
  indexBytes: 0,
  search: () => Promise.resolve([]),
});

export function useEmbeddings(): EmbeddingsContextValue {
  return useContext(EmbeddingsContext);
}
