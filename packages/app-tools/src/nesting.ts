/** Caixa dentro de caixa (docs/data-model.md): validação do campo parentBoxCode. */

export type ParentBoxProblem = 'self' | 'cycle';

/**
 * Verifica se `code` pode ficar dentro de `parentCode`: não pode ser a própria caixa nem uma
 * caixa que já está (direta ou indiretamente) dentro de `code`. `parentOf` devolve a mãe atual
 * de cada caixa (inclusive removidas, para não deixar ciclos escondidos).
 */
export function parentBoxProblem(
  code: string,
  parentCode: string | null,
  parentOf: (code: string) => string | null | undefined,
): ParentBoxProblem | null {
  if (!parentCode) return null;
  if (parentCode === code) return 'self';
  const seen = new Set<string>();
  for (let current: string | null | undefined = parentCode; current && !seen.has(current); current = parentOf(current)) {
    if (current === code) return 'cycle';
    seen.add(current);
  }
  return null;
}
