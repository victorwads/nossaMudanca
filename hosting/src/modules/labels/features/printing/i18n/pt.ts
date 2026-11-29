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
  bluetoothPrinting: (percent) => `Enviando… ${percent}%`,
  bluetoothDisconnect: 'Desconectar',
  bluetoothConnected: (name) => `Impressora conectada: ${name}`,
  bluetoothUnsupported: 'Impressão Bluetooth requer Chrome/Edge em HTTPS ou localhost.',
  bluetoothDone: (count) => `Envio de ${labels(count)} concluído. Confira o papel.`,
  bluetoothTooMany: (max) => `Envie no máximo ${max} etiquetas por vez via Bluetooth.`,
  bluetoothError: (message) => `Falha na impressora: ${message}`,
  orientationLabel: 'Orientação no papel:',
  orientation: { portrait: 'Em pé (girada)', landscape: 'Deitada' },
  orientationOption: (label, selected) => `Orientação ${label}${selected ? ' (selecionada)' : ''}`,
  densityLabel: 'Intensidade da impressão:',
  density: { low: 'Baixa', medium: 'Média', high: 'Alta', max: 'Máxima' },
  densityOption: (label, selected) => `Intensidade ${label}${selected ? ' (selecionada)' : ''}`,
  previewHidden: (count) => `+ ${count} ${count === 1 ? 'etiqueta' : 'etiquetas'} na impressão`,
  empty: 'Nenhuma etiqueta para imprimir.',
};

export default pt;
