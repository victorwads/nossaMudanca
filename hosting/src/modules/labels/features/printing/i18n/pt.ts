import type PrintingTranslation from './base';

const labels = (count: number) => (count === 1 ? 'etiqueta' : `${count} etiquetas`);

const pt: PrintingTranslation = {
  noItems: 'Sem itens registrados',
  itemLine: (quantity, name) => (quantity === 1 ? name : `${quantity}× ${name}`),
  moreItems: (count) => `Mais ${count} ${count === 1 ? 'item' : 'itens'}`,
  qrTitle: (code) => `QR code da caixa ${code}`,
  print: (count) => `🖨 Imprimir ${labels(count)}`,
  bluetoothConnect: 'Conectar impressora Bluetooth (PD01)',
  bluetoothConnecting: 'Conectando…',
  bluetoothPrint: (count) => `Imprimir ${labels(count)} via Bluetooth`,
  bluetoothPrinting: (current, total) => `Imprimindo ${current} de ${total}…`,
  bluetoothDisconnect: 'Desconectar',
  bluetoothConnected: (name) => `Impressora conectada: ${name}`,
  bluetoothUnsupported: 'Impressão Bluetooth requer Chrome/Edge em HTTPS ou localhost.',
  bluetoothDone: (count) => `Envio de ${labels(count)} concluído. Confira o papel.`,
  bluetoothError: (message) => `Falha na impressora: ${message}`,
  copiesLabel: 'Cópias por caixa:',
  copiesDecrease: 'Menos uma cópia',
  copiesIncrease: 'Mais uma cópia',
  copiesHint: (boxes, total) =>
    boxes === 1 ? `${total} no total` : `${boxes} caixas, ${total} etiquetas no total`,
  orientationLabel: 'Orientação no papel:',
  orientation: { portrait: 'Em pé (girada)', landscape: 'Deitada' },
  orientationOption: (label, selected) => `Orientação ${label}${selected ? ' (selecionada)' : ''}`,
  energyLabel: 'Intensidade da impressão (energia):',
  previewHidden: (count) => `+ ${count} ${count === 1 ? 'etiqueta' : 'etiquetas'} na impressão`,
  empty: 'Nenhuma etiqueta para imprimir.',
};

export default pt;
