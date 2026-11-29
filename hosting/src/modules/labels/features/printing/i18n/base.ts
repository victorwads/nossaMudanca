import type { Translation } from '@wads.dev/i18n-ts';

export default interface PrintingTranslation extends Translation {
  noItems: string;
  itemLine: (quantity: number, name: string) => string;
  moreItems: (count: number) => string;
  qrTitle: (code: string) => string;
  print: (count: number) => string;
  bluetoothConnecting: string;
  bluetoothPrint: (count: number) => string;
  bluetoothPrinting: (current: number, total: number) => string;
  bluetoothDisconnect: string;
  bluetoothPrinterName: (name: string) => string;
  bluetoothOverlayTitle: string;
  bluetoothProgress: (percent: number) => string;
  bluetoothCancel: string;
  bluetoothCancelled: (sent: number, total: number) => string;
  bluetoothUnsupported: string;
  bluetoothDone: (count: number) => string;
  bluetoothError: (message: string) => string;
  copiesLabel: string;
  copiesDecrease: string;
  copiesIncrease: string;
  copiesHint: (boxes: number, total: number) => string;
  orientationLabel: string;
  orientation: Record<'portrait' | 'landscape', string>;
  orientationOption: (label: string, selected: boolean) => string;
  energyLabel: string;
  previewHidden: (count: number) => string;
  empty: string;
}
