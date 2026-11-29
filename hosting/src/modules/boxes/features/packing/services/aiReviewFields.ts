import { serverTimestamp, type FieldValue } from 'firebase/firestore';

/**
 * Campos que voltam a revisão da IA para pendente (docs/data-model.md, "Revisão de itens pela IA").
 * Vão no mesmo batch de qualquer upload/remoção de foto (caixa ou item) ou áudio.
 * Caminhos com ponto preservam `validatedAt`/`validatedBy` anteriores.
 */
export function aiReviewPendingFields(): Record<string, FieldValue | string> {
  return { 'aiReview.status': 'pending', 'aiReview.contentChangedAt': serverTimestamp() };
}
