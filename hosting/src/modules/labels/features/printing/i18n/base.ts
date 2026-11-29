import type { Translation } from '@wads.dev/i18n-ts';

export default interface PrintingTranslation extends Translation {
  noItems: string;
  itemLine: (quantity: number, name: string) => string;
  moreItems: (count: number) => string;
  qrTitle: (code: string) => string;
  print: (count: number) => string;
  bluetoothConnect: string;
  bluetoothConnecting: string;
  bluetoothPrint: (count: number) => string;
  bluetoothPrinting: (percent: number) => string;
  bluetoothDisconnect: string;
  bluetoothConnected: (name: string) => string;
  bluetoothUnsupported: string;
  bluetoothDone: (count: number) => string;
  bluetoothTooMany: (max: number) => string;
  bluetoothError: (message: string) => string;
  orientationLabel: string;
  orientation: Record<'portrait' | 'landscape', string>;
  orientationOption: (label: string, selected: boolean) => string;
  densityLabel: string;
  density: Record<'low' | 'medium' | 'high' | 'max', string>;
  densityOption: (label: string, selected: boolean) => string;
  previewHidden: (count: number) => string;
  empty: string;
}
