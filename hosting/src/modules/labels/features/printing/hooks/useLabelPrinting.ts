import { useMemo, useSyncExternalStore } from 'react';
import { useTranslation } from '@/shared/i18n';
import {
  buildLabelContent,
  fragileBadgeSize,
  fragileLabelText,
  fragileTitleSize,
  labelText,
  type LabelSource,
} from '../models/label';
import {
  effectiveCounts,
  isValidCounts,
  MAX_FRAGILE_COPIES,
  MAX_PRINT_COPIES,
  printSequence,
  type PrintCounts,
} from '../models/printCopies';
import {
  formatPrintEnergy,
  MAX_PRINT_ENERGY,
  MIN_PRINT_ENERGY,
  PRINT_ENERGY_STEP,
} from '../models/printEnergy';
import { PRINT_ORIENTATIONS, type PrintOrientation } from '../models/printOrientation';
import { printWithBrowser } from '../services/browserPrint';
import {
  bluetoothPrinter,
  type BluetoothFeedback,
  type PrintableLabel,
} from '../services/bluetoothPrinter';
import { qrMatrix } from '@/shared/qr';

type BoxPrintable = Extract<PrintableLabel, { kind: 'box' }>;
type FragilePrintable = Extract<PrintableLabel, { kind: 'fragile' }>;

/** Etiqueta da caixa pronta para a prévia/folha (com o selo FRÁGIL, se for o caso). */
export type RenderedBoxLabel = BoxPrintable & {
  key: string;
  qrTitle: string;
  fragileBadge: { text: string; sizeMm: number } | null;
};

/** Etiqueta FRÁGIL separada pronta para a prévia/folha. */
export type RenderedFragileLabel = FragilePrintable & {
  key: string;
  label: string;
  titleSizeMm: number;
};

export type RenderedLabel = RenderedBoxLabel | RenderedFragileLabel;

/** Comportamento de impressão de etiquetas: navegador (window.print) e Bluetooth (PD01). */
export function useLabelPrinting(
  sources: readonly LabelSource[],
  onBoxPrinted?: (code: string) => void,
) {
  const { scoped: t } = useTranslation((translation) => translation.labels.printing);
  const bluetooth = useSyncExternalStore(bluetoothPrinter.subscribe, bluetoothPrinter.getState);

  /** Por caixa: a etiqueta (com selo, se frágil) e a etiqueta FRÁGIL separada (ou null). */
  const boxes = useMemo(
    () =>
      sources.map((source) => {
        const content = buildLabelContent(source);
        const text = labelText(content, t);
        const label: RenderedBoxLabel = {
          kind: 'box',
          key: content.code,
          text,
          qr: qrMatrix(content.qrValue),
          qrTitle: t.qrTitle(content.code),
          fragileBadge: text.fragile
            ? { text: text.fragile, sizeMm: fragileBadgeSize(text.fragile) }
            : null,
        };
        const fragileText = fragileLabelText(source, t);
        const fragile: RenderedFragileLabel | null = fragileText
          ? {
              kind: 'fragile',
              key: `${content.code}-fragile`,
              text: fragileText,
              label: t.fragileQrTitle(content.code),
              titleSizeMm: fragileTitleSize(fragileText.title),
            }
          : null;
        return { label, fragile };
      }),
    [sources, t],
  );
  const fragileBoxes = boxes.filter((box) => box.fragile).length;
  const hasFragile = fragileBoxes > 0;
  /** Cópias 0 só valem com etiquetas FRÁGIL (imprimir só as FRÁGIL). */
  const counts = effectiveCounts(
    { copies: bluetooth.copies, fragileCopies: bluetooth.fragileCopies },
    hasFragile,
  );
  const change = (next: PrintCounts) => {
    if (isValidCounts(next, hasFragile)) bluetoothPrinter.setCounts(next);
  };
  /** Tudo o que sai no mesmo trabalho (cópias e etiquetas FRÁGIL incluídas). */
  const sequence = useMemo<RenderedLabel[]>(
    () => printSequence<RenderedLabel>(boxes, counts.copies, counts.fragileCopies),
    [boxes, counts.copies, counts.fragileCopies],
  );

  const feedbackText = (feedback: BluetoothFeedback | null): string | null => {
    if (!feedback) return null;
    switch (feedback.kind) {
      case 'done':
        return t.bluetoothDone(feedback.count);
      case 'cancelled':
        return t.bluetoothCancelled(feedback.sent, feedback.total);
      case 'unsupported':
        return t.bluetoothUnsupported;
      case 'error':
        return t.bluetoothError(feedback.message);
    }
  };

  return {
    t,
    count: boxes.length,
    /** Prévia das primeiras caixas: a etiqueta e, se frágil, a etiqueta FRÁGIL. */
    preview: (limit: number): RenderedLabel[] =>
      boxes.slice(0, limit).flatMap(({ label, fragile }) => (fragile ? [label, fragile] : [label])),
    /** Total de etiquetas impressas (caixas × cópias + etiquetas FRÁGIL). */
    total: sequence.length,
    /** Folhas do window.print, na mesma sequência do Bluetooth. */
    sheet: sequence.map((label, index) => ({ ...label, key: `${label.key}-${index}` })),
    /** Etiquetas FRÁGIL por caixa frágil (só aparece quando há caixa frágil). */
    fragileCopies: hasFragile
      ? {
          value: counts.fragileCopies,
          boxes: fragileBoxes,
          decrease: () => change({ ...counts, fragileCopies: counts.fragileCopies - 1 }),
          increase: () => change({ ...counts, fragileCopies: counts.fragileCopies + 1 }),
          canDecrease: isValidCounts(
            { ...counts, fragileCopies: counts.fragileCopies - 1 },
            hasFragile,
          ),
          canIncrease: counts.fragileCopies < MAX_FRAGILE_COPIES,
        }
      : null,
    copies: {
      value: counts.copies,
      canDecrease: isValidCounts({ ...counts, copies: counts.copies - 1 }, hasFragile),
      canIncrease: counts.copies < MAX_PRINT_COPIES,
      decrease: () => change({ ...counts, copies: counts.copies - 1 }),
      increase: () => change({ ...counts, copies: counts.copies + 1 }),
    },
    printWithBrowser: () => printWithBrowser(bluetooth.orientation),
    orientations: PRINT_ORIENTATIONS.map((value) => ({
      value,
      label: t.orientation[value],
      selected: value === bluetooth.orientation,
    })),
    setOrientation: (orientation: PrintOrientation) => bluetoothPrinter.setOrientation(orientation),
    bluetooth: {
      ...bluetooth,
      busy: bluetooth.phase !== 'idle',
      feedbackText: feedbackText(bluetooth.feedback),
      feedbackIsError:
        bluetooth.feedback?.kind === 'error' || bluetooth.feedback?.kind === 'unsupported',
      energyRange: { min: MIN_PRINT_ENERGY, max: MAX_PRINT_ENERGY, step: PRINT_ENERGY_STEP },
      energyText: formatPrintEnergy(bluetooth.energy),
      setEnergy: (energy: number) => bluetoothPrinter.setEnergy(energy),
      disconnect: () => bluetoothPrinter.disconnect(),
      cancel: () => bluetoothPrinter.cancel(),
      print: () => void bluetoothPrinter.print(sequence, onBoxPrinted),
    },
  };
}
