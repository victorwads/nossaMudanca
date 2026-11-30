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
