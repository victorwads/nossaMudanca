/** Cópias da etiqueta por caixa: padrão 3 (uma em cima e uma em cada lateral). */
export const MIN_PRINT_COPIES = 1;
export const MAX_PRINT_COPIES = 20;
export const DEFAULT_PRINT_COPIES = 3;

/** Etiquetas FRÁGIL separadas por caixa frágil: padrão 2 (0 = só o selo na etiqueta da caixa). */
export const MIN_FRAGILE_COPIES = 0;
export const MAX_FRAGILE_COPIES = 20;
export const DEFAULT_FRAGILE_COPIES = 2;

export function clampFragileCopies(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_FRAGILE_COPIES;
  return Math.min(MAX_FRAGILE_COPIES, Math.max(MIN_FRAGILE_COPIES, Math.round(value)));
}

/**
 * Sequência impressa (Bluetooth e navegador, no mesmo trabalho): por caixa, as cópias da
 * etiqueta e, se frágil, as etiquetas FRÁGIL logo depois, para colar tudo junto.
 */
export function printSequence<T>(
  boxes: readonly { label: T; fragile: T | null }[],
  copies: number,
  fragileCopies: number,
): T[] {
  const fragileCount = clampFragileCopies(fragileCopies);
  return boxes.flatMap(({ label, fragile }) => [
    ...expandCopies([label], copies),
    ...(fragile ? Array.from({ length: fragileCount }, () => fragile) : []),
  ]);
}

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
