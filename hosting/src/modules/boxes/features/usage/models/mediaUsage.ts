/** Totais de um tipo de mídia na nuvem. `withoutSize`: documentos antigos sem `sizeBytes`. */
export interface MediaTotals {
  count: number;
  bytes: number;
  withoutSize: number;
}

export interface MediaUsage {
  photos: MediaTotals;
  audios: MediaTotals;
}

/** Campos lidos dos documentos de foto/áudio. */
export interface MediaSizeFields {
  sizeBytes?: unknown;
  deletedAt?: unknown;
}

/** Soma os tamanhos, ignorando removidos (deletedAt). */
export function sumMedia(documents: readonly MediaSizeFields[]): MediaTotals {
  const totals: MediaTotals = { count: 0, bytes: 0, withoutSize: 0 };
  for (const document of documents) {
    if (document.deletedAt) continue;
    totals.count += 1;
    if (typeof document.sizeBytes === 'number' && document.sizeBytes >= 0) {
      totals.bytes += document.sizeBytes;
    } else {
      totals.withoutSize += 1;
    }
  }
  return totals;
}

/**
 * Total para exibir: os itens sem tamanho entram pela média dos que têm (estimado).
 * Sem nenhum tamanho conhecido não há como estimar e só a soma conhecida é devolvida.
 */
export function displayBytes(totals: MediaTotals): { bytes: number; estimated: boolean } {
  const known = totals.count - totals.withoutSize;
  if (totals.withoutSize === 0 || known === 0) return { bytes: totals.bytes, estimated: false };
  return {
    bytes: totals.bytes + (totals.bytes / known) * totals.withoutSize,
    estimated: true,
  };
}
