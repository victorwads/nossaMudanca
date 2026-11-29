import { useMemo, useSyncExternalStore } from 'react';
import { useTranslation } from '@/shared/i18n';
import { buildLabelContent, labelText, type LabelSource } from '../models/label';
import { PRINT_DENSITIES, type PrintDensity } from '../models/printDensity';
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
      case 'tooMany':
        return t.bluetoothTooMany(feedback.max);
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
    printWithBrowser: () => window.print(),
    bluetooth: {
      ...bluetooth,
      busy: bluetooth.phase !== 'idle',
      feedbackText: feedbackText(bluetooth.feedback),
      feedbackIsError: bluetooth.feedback?.kind !== 'done',
      densities: PRINT_DENSITIES.map((value) => ({
        value,
        label: t.density[value],
        selected: value === bluetooth.density,
      })),
      setDensity: (density: PrintDensity) => bluetoothPrinter.setDensity(density),
      connect: () => void bluetoothPrinter.connect(),
      disconnect: () => bluetoothPrinter.disconnect(),
      print: () => void bluetoothPrinter.print(labels),
    },
  };
}
