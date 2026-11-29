import type PackingTranslation from '../i18n/base';
import type { Box } from '../models/box';
import { packingPaths } from '../paths';

export interface ParentBadge {
  label: string;
  /** Caminho da caixa mãe; null quando ela foi removida. */
  to: string | null;
}

/**
 * Badge "dentro de CX-00N" da caixa. Com `boxes` ainda não carregado, assume que a mãe existe;
 * mãe fora da lista aparece como caixa removida (sem link).
 */
export function parentBadge(
  box: Pick<Box, 'parentBoxCode'>,
  boxes: readonly Pick<Box, 'code'>[] | null,
  t: PackingTranslation['nesting'],
): ParentBadge | null {
  const code = box.parentBoxCode;
  if (!code) return null;
  if (boxes && !boxes.some((candidate) => candidate.code === code)) {
    return { label: t.insideRemoved(code), to: null };
  }
  return { label: t.inside(code), to: packingPaths.detail(code) };
}
