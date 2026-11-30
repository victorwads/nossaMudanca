/** Trechos de ~400 tokens com ~50 de sobreposição (contexto máximo do modelo: 2048). */
export const CHUNK_MAX_TOKENS = 400;
export const CHUNK_OVERLAP_TOKENS = 50;

/**
 * Estimativa sem tokenizer (o tokenizer real fica no worker): ~1,3 token por palavra em
 * português/inglês. Só decide onde cortar; o consumo usa a contagem real do modelo.
 */
const TOKENS_PER_WORD = 1.3;

const words = (text: string): string[] => text.split(/\s+/).filter(Boolean);

export function estimateTokens(text: string): number {
  return Math.ceil(words(text).length * TOKENS_PER_WORD);
}

/**
 * Divide o texto em trechos por palavras. Texto curto vira um trecho só; vazio, nenhum.
 * Cada trecho repete o final do anterior (sobreposição) para não cortar uma ideia ao meio.
 */
export function chunkWords(
  text: string,
  maxTokens: number = CHUNK_MAX_TOKENS,
  overlapTokens: number = CHUNK_OVERLAP_TOKENS,
): { text: string; start: number; end: number }[] {
  const all = words(text);
  if (all.length === 0) return [];
  const size = Math.max(1, Math.floor(maxTokens / TOKENS_PER_WORD));
  const overlap = Math.min(size - 1, Math.floor(overlapTokens / TOKENS_PER_WORD));
  const step = Math.max(1, size - overlap);
  const chunks: { text: string; start: number; end: number }[] = [];
  for (let start = 0; start < all.length; start += step) {
    const end = Math.min(all.length, start + size);
    chunks.push({ text: all.slice(start, end).join(' '), start, end });
    if (start + size >= all.length) break;
  }
  return chunks;
}

export function chunkText(text: string, maxTokens?: number, overlapTokens?: number): string[] {
  return chunkWords(text, maxTokens, overlapTokens).map((chunk) => chunk.text);
}
