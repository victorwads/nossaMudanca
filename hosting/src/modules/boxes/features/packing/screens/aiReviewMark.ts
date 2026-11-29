import type PackingTranslation from '../i18n/base';
import { aiReviewOf } from '../models/box';

/** Ícone ao lado do nome da caixa: check verde quando validada, discreto quando pendente. */
export function aiReviewMark(
  box: Parameters<typeof aiReviewOf>[0],
  t: PackingTranslation['aiReview'],
): { tone: 'success' | 'pending'; label: string } | null {
  const status = aiReviewOf(box);
  if (status === 'validated') return { tone: 'success', label: t.validated };
  if (status === 'pending') return { tone: 'pending', label: t.pending };
  return null;
}
