import type PackingTranslation from '../i18n/base';
import { aiReviewOf, type Box } from '../models/box';

export interface BoxMark {
  tone: 'fragile' | 'success' | 'pending' | 'empty';
  label: string;
  /** Início do tempo decorrido mostrado ao lado do ícone. */
  elapsedSince?: string | null;
  /** Texto curto visível ao lado do ícone. */
  caption?: string | null;
}

/**
 * Ícones ao lado do nome: taça = caixa frágil; check verde = caixa fechada (decisão do usuário);
 * relógio = revisão da IA pendente, independente de fechada. Validada e aberta: nada.
 */
export function boxMarks(
  box: Parameters<typeof aiReviewOf>[0] &
    Pick<Box, 'closed' | 'aiReviewChangedAt' | 'fragile' | 'fragileNote'>,
  t: PackingTranslation['marks'],
): BoxMark[] {
  return [
    // Taça em tom de alerta: caixa frágil (docs/data-model.md, "Caixa frágil").
    ...(box.fragile ? [{ tone: 'fragile' as const, label: t.fragile(box.fragileNote) }] : []),
    ...(box.closed ? [{ tone: 'success' as const, label: t.closed }] : []),
    ...(aiReviewOf(box) === 'pending'
      ? [
          {
            tone: 'pending' as const,
            label: t.aiPending,
            // Sem contentChangedAt (caixas antigas): só o relógio.
            elapsedSince: box.aiReviewChangedAt,
          },
        ]
      : []),
  ];
}

/** Só na lista: caixa sem nenhum item (itens removidos já não contam). */
export function emptyBoxMark(box: Pick<Box, 'items'>, t: PackingTranslation['marks']): BoxMark[] {
  return box.items.length === 0 ? [{ tone: 'empty', label: t.empty, caption: t.emptyCaption }] : [];
}
