import { useMemo, useSyncExternalStore } from 'react';
import { useTranslation } from '@/shared/i18n';
import { buildLabelContent, labelText, type LabelSource } from '../models/label';
import { expandCopies, MAX_PRINT_COPIES, MIN_PRINT_COPIES } from '../models/printCopies';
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

export interface RenderedLabel extends PrintableLabel {
  key: string;
  qrTitle: string;
}

/** Comportamento de impressão de etiquetas: navegador (window.print) e Bluetooth (PD01). */
export function useLabelPrinting(sources: readonly LabelSource[]) {
  const { scoped: t } = useTranslation((translation) => translation.labels.printing);
  const bluetooth = useSyncExternalStore(bluetoothPrinter.subscribe, bluetoothPrinter.getState);

  const labels = useMemo<RenderedLabel[]>(
    () =>
      sources.map((source) => {
        const content = buildLabelContent(source);
        return {
          key: content.code,
          text: labelText(content, t),
          qr: qrMatrix(content.qrValue),
          qrTitle: t.qrTitle(content.code),
        };
      }),
    [sources, t],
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
    labels,
    count: labels.length,
    /** Total de etiquetas impressas (caixas × cópias). */
    total: labels.length * bluetooth.copies,
    /** Folhas do window.print: cada caixa repetida pelas cópias. */
    sheet: expandCopies(labels, bluetooth.copies).map((label, index) => ({
      ...label,
      key: `${label.key}-${index}`,
    })),
    copies: {
      value: bluetooth.copies,
      canDecrease: bluetooth.copies > MIN_PRINT_COPIES,
      canIncrease: bluetooth.copies < MAX_PRINT_COPIES,
      decrease: () => bluetoothPrinter.setCopies(bluetooth.copies - 1),
      increase: () => bluetoothPrinter.setCopies(bluetooth.copies + 1),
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
      print: () => void bluetoothPrinter.print(labels),
    },
  };
}
