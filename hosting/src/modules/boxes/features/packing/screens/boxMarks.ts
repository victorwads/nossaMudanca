import type PackingTranslation from '../i18n/base';
import { aiReviewOf, boxKind, type Box } from '../models/box';
import type { BoxMediaStatus } from '../models/boxMediaStatus';

export interface BoxMark {
  tone: 'fragile' | 'success' | 'pending' | 'empty' | 'car' | 'internal' | 'labeled';
  label: string;
  /** Início do tempo decorrido mostrado ao lado do ícone. */
  elapsedSince?: string | null;
  /** Texto curto visível ao lado do ícone. */
  caption?: string | null;
}

/**
 * Ícones ao lado do nome: carro = vai no carro (CR); caixa dentro de caixa = interna (CI); taça = caixa frágil; check verde = caixa fechada (decisão do usuário);
 * relógio = revisão da IA pendente, independente de fechada. Validada e aberta: nada.
 */
export function boxMarks(
  box: Parameters<typeof aiReviewOf>[0] &
    Pick<Box, 'closed' | 'aiReviewChangedAt' | 'fragile' | 'fragileNote' | 'labeledAt'> &
    Partial<Pick<Box, 'code' | 'transport' | 'parentBoxCode'>>,
  t: PackingTranslation['marks'],
  media: BoxMediaStatus = null,
): BoxMark[] {
  const kind = boxKind({
    code: box.code ?? '',
    transport: box.transport ?? 'truck',
    parentBoxCode: box.parentBoxCode ?? null,
  });
  return [
    // Carro (CR) ou caixa interna (CI/dentro de outra): não vão soltas no caminhão.
    ...(kind === 'car' ? [{ tone: 'car' as const, label: t.car }] : []),
    ...(kind === 'internal' ? [{ tone: 'internal' as const, label: t.internal }] : []),
    // Taça em tom de alerta: caixa frágil (docs/data-model.md, "Caixa frágil").
    ...(box.fragile ? [{ tone: 'fragile' as const, label: t.fragile(box.fragileNote) }] : []),
    ...(box.closed ? [{ tone: 'success' as const, label: t.closed }] : []),
    ...(box.labeledAt ? [{ tone: 'labeled' as const, label: t.labeled }] : []),
    ...(media === 'processed'
      ? [{ tone: 'success' as const, label: t.mediaProcessed, caption: t.mediaProcessed }]
      : []),
    ...(media === 'processing'
      ? [{ tone: 'pending' as const, label: t.mediaPending, caption: t.mediaPending }]
      : []),
    ...(aiReviewOf(box) === 'pending'
      ? [
          {
            tone: 'pending' as const,
            label: t.aiPending,
            caption: t.aiPending,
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
