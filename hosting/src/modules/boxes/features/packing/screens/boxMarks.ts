import type PackingTranslation from '../i18n/base';
import { aiReviewOf, type Box } from '../models/box';

export interface BoxMark {
  tone: 'success' | 'pending';
  label: string;
}

/**
 * Ícones ao lado do nome: check verde = caixa fechada (decisão do usuário);
 * relógio = revisão da IA pendente, independente de fechada. Validada e aberta: nada.
 */
export function boxMarks(
  box: Parameters<typeof aiReviewOf>[0] & Pick<Box, 'closed'>,
  t: PackingTranslation['marks'],
): BoxMark[] {
  return [
    ...(box.closed ? [{ tone: 'success' as const, label: t.closed }] : []),
    ...(aiReviewOf(box) === 'pending' ? [{ tone: 'pending' as const, label: t.aiPending }] : []),
  ];
}
