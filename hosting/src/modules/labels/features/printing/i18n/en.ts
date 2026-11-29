import type PrintingTranslation from './base';

const labels = (count: number) => (count === 1 ? 'label' : `${count} labels`);

/** "Contém vidro" → "contém vidro"; siglas ("TV") ficam como estão. */
const lowerFirst = (text: string) =>
  /^\p{Lu}\p{Ll}/u.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;

const en: PrintingTranslation = {
  noItems: 'No items recorded',
  fragileBadge: 'FRAGILE',
  fragileTitle: 'FRAGILE',
  fragileCaution: (note) =>
    !note
      ? 'Handle with care — glass'
      : /^(handle|careful|caution)/i.test(note)
        ? note
        : `Handle with care — ${lowerFirst(note)}`,
  fragileQrTitle: (code) => `FRAGILE label for box ${code}`,
  fragileCopiesLabel: 'FRAGILE labels:',
  onlyFragileHint: (total) => `FRAGILE only: ${total} in total`,
  fragileCopiesDecrease: 'One FRAGILE label less',
  fragileCopiesIncrease: 'One FRAGILE label more',
  fragileCopiesHint: (boxes) =>
    boxes === 1 ? 'per fragile box' : `per fragile box (${boxes} fragile boxes)`,
  itemLine: (quantity, name) => (quantity === 1 ? name : `${quantity}× ${name}`),
  moreItems: (count) => `${count} more ${count === 1 ? 'item' : 'items'}`,
  qrTitle: (code) => `QR code for box ${code}`,
  print: (count) => `🖨 Print ${labels(count)}`,
  bluetoothConnecting: 'Connecting to the printer…',
  bluetoothPrint: (count) => `Print ${labels(count)} via Bluetooth`,
  bluetoothPrinting: (current, total) => `Printing ${current} of ${total}…`,
  bluetoothDisconnect: 'Disconnect',
  bluetoothPrinterName: (name) => `Printer: ${name}`,
  bluetoothOverlayTitle: 'Printing labels',
  bluetoothProgress: (percent) => `${percent}% sent — keep this screen open.`,
  bluetoothCancel: 'Cancel',
  bluetoothCancelled: (sent, total) =>
    `Printing cancelled (${sent} of ${total} sent). Printer disconnected.`,
  bluetoothUnsupported: 'Bluetooth printing requires Chrome/Edge on HTTPS or localhost.',
  bluetoothDone: (count) => `Sent ${labels(count)} and disconnected the printer. Check the paper.`,
  bluetoothError: (message) => `Printer error: ${message}`,
  copiesLabel: 'Copies per box:',
  copiesDecrease: 'One copy less',
  copiesIncrease: 'One copy more',
  copiesHint: (boxes, total) =>
    boxes === 1 ? `${total} in total` : `${boxes} boxes, ${total} labels in total`,
  orientationLabel: 'Paper orientation:',
  orientation: { portrait: 'Portrait (rotated)', landscape: 'Landscape' },
  orientationOption: (label, selected) => `Orientation ${label}${selected ? ' (selected)' : ''}`,
  energyLabel: 'Print darkness (energy):',
  previewHidden: (count) => `+ ${count} more ${count === 1 ? 'label' : 'labels'} when printing`,
  empty: 'No labels to print.',
};

export default en;
