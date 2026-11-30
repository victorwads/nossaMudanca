import type { EmbeddingEntry } from './embeddingIndex';

/** Bytes aproximados do vetor em cache: 8 por número + texto + metadados (~200). */
export function estimateIndexBytes(entries: Iterable<EmbeddingEntry>): number {
  let bytes = 0;
  for (const entry of entries) bytes += entry.vector.length * 8 + entry.text.length * 2 + 200;
  return bytes;
}
