import type { ModelState } from '../services/embeddingClient';
import type { IndexStatus } from '../services/indexQueue';

export type SearchRing =
  | { kind: 'download'; loaded: number; total: number }
  | { kind: 'indexing'; indexed: number; total: number };

export interface SearchRingInput {
  active: boolean;
  model: ModelState;
  status: IndexStatus;
  /**
   * O modelo já estava no aparelho antes de carregar? `null` = ainda verificando.
   * Abrir o modelo do cache a cada boot não é trabalho a mostrar; só o download real.
   */
  modelCached: boolean | null;
}

/**
 * Anel de progresso da indexação no cabeçalho. Só existe quando há trabalho real:
 * download do modelo (primeiro acesso ou pedido do usuário) ou ao menos um trecho cujo
 * hash mudou/sem vetor (`total > indexed`, calculado depois de ler a réplica e o índice).
 * Estados transitórios do boot (verificando cache, abrindo o modelo, réplica carregando) não aparecem.
 */
export function searchRing({
  active,
  model,
  status,
  modelCached,
}: SearchRingInput): SearchRing | null {
  if (!active) return null;
  if (model.status === 'loading' && modelCached === false)
    return { kind: 'download', loaded: model.loaded, total: model.total };
  if (status.phase !== 'error' && status.total > status.indexed)
    return { kind: 'indexing', indexed: status.indexed, total: status.total };
  return null;
}
