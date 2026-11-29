import type PrintingTranslation from './base';

const labels = (count: number) => (count === 1 ? 'label' : `${count} labels`);

const en: PrintingTranslation = {
  noItems: 'No items recorded',
  itemLine: (quantity, name) => (quantity === 1 ? name : `${quantity}× ${name}`),
  moreItems: (count) => `${count} more ${count === 1 ? 'item' : 'items'}`,
  qrTitle: (code) => `QR code for box ${code}`,
  print: (count) => `🖨 Print ${labels(count)}`,
  bluetoothConnect: 'Connect Bluetooth printer (PD01)',
  bluetoothConnecting: 'Connecting…',
  bluetoothPrint: (count) => `Print ${labels(count)} via Bluetooth`,
  bluetoothPrinting: (percent) => `Sending… ${percent}%`,
  bluetoothDisconnect: 'Disconnect',
  bluetoothConnected: (name) => `Printer connected: ${name}`,
  bluetoothUnsupported: 'Bluetooth printing requires Chrome/Edge on HTTPS or localhost.',
  bluetoothDone: (count) => `Sent ${labels(count)}. Check the paper.`,
  bluetoothTooMany: (max) => `Send at most ${max} labels at a time via Bluetooth.`,
  bluetoothError: (message) => `Printer error: ${message}`,
  orientationLabel: 'Paper orientation:',
  orientation: { portrait: 'Portrait (rotated)', landscape: 'Landscape' },
  orientationOption: (label, selected) => `Orientation ${label}${selected ? ' (selected)' : ''}`,
  densityLabel: 'Print darkness:',
  density: { low: 'Low', medium: 'Medium', high: 'High', max: 'Maximum' },
  densityOption: (label, selected) => `Darkness ${label}${selected ? ' (selected)' : ''}`,
  previewHidden: (count) => `+ ${count} more ${count === 1 ? 'label' : 'labels'} when printing`,
  empty: 'No labels to print.',
};

export default en;
