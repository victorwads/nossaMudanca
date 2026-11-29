/** Cópias da etiqueta por caixa: padrão 3 (uma em cima e uma em cada lateral). */
export const MIN_PRINT_COPIES = 1;
export const MAX_PRINT_COPIES = 20;
export const DEFAULT_PRINT_COPIES = 3;

export function clampPrintCopies(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_PRINT_COPIES;
  return Math.min(MAX_PRINT_COPIES, Math.max(MIN_PRINT_COPIES, Math.round(value)));
}

/** Repete cada item `copies` vezes, mantendo as cópias de uma mesma caixa juntas. */
export function expandCopies<T>(items: readonly T[], copies: number): T[] {
  const count = clampPrintCopies(copies);
  return items.flatMap((item) => Array.from({ length: count }, () => item));
}

/** Divide uma lista em blocos de no máximo `size` itens. */
export function chunk<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size)
    chunks.push(items.slice(index, index + size));
  return chunks;
}
