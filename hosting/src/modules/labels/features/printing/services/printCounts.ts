import type { PrintCounts } from '../models/printCopies';
import { bluetoothPrinter } from './bluetoothPrinter';

/** Quantidades de impressão (cópias e etiquetas FRÁGIL), lidas e gravadas por outros módulos. */
export const labelPrintCounts = {
  get: (): PrintCounts => {
    const { copies, fragileCopies } = bluetoothPrinter.getState();
    return { copies, fragileCopies };
  },
  /** As duas em 0 são recusadas. */
  set: (counts: PrintCounts) => {
    bluetoothPrinter.setCounts(counts);
  },
};
