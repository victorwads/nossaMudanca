/** API pública do módulo de etiquetas. */
export {
  LabelPrintPanel,
  type LabelPrintPanelProps,
} from './features/printing/components/LabelPrintPanel';
export { useLabelPrinting } from './features/printing/hooks/useLabelPrinting';
export type { LabelSource } from './features/printing/models/label';
export { DEFAULT_FRAGILE_COPIES, type PrintCounts } from './features/printing/models/printCopies';
export { labelPrintCounts } from './features/printing/services/printCounts';
