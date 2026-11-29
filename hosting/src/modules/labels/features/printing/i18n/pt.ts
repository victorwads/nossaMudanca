import type PrintingTranslation from './base';

const labels = (count: number) => (count === 1 ? 'etiqueta' : `${count} etiquetas`);

/** "Contém vidro" → "contém vidro"; siglas ("TV") ficam como estão. */
const lowerFirst = (text: string) =>
  /^\p{Lu}\p{Ll}/u.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;

const pt: PrintingTranslation = {
  noItems: 'Sem itens registrados',
  fragileBadge: 'FRÁGIL',
  fragileTitle: 'FRÁGIL',
  fragileCaution: (note) =>
    !note
      ? 'Cuidado — contém vidro'
      : /^cuidado/i.test(note)
        ? note
        : `Cuidado — ${lowerFirst(note)}`,
  fragileQrTitle: (code) => `Etiqueta FRÁGIL da caixa ${code}`,
  fragileCopiesLabel: 'Etiquetas FRÁGIL:',
  onlyFragileHint: (total) => `só FRÁGIL: ${total} no total`,
  fragileCopiesDecrease: 'Uma etiqueta FRÁGIL a menos',
  fragileCopiesIncrease: 'Uma etiqueta FRÁGIL a mais',
  fragileCopiesHint: (boxes) =>
    boxes === 1 ? 'por caixa frágil' : `por caixa frágil (${boxes} caixas frágeis)`,
  itemLine: (quantity, name) => (quantity === 1 ? name : `${quantity}× ${name}`),
  moreItems: (count) => `Mais ${count} ${count === 1 ? 'item' : 'itens'}`,
  qrTitle: (code) => `QR code da caixa ${code}`,
  print: (count) => `🖨 Imprimir ${labels(count)}`,
  bluetoothConnecting: 'Conectando à impressora…',
  bluetoothPrint: (count) => `Imprimir ${labels(count)} via Bluetooth`,
  bluetoothPrinting: (current, total) => `Imprimindo ${current} de ${total}…`,
  bluetoothDisconnect: 'Desconectar',
  bluetoothPrinterName: (name) => `Impressora: ${name}`,
  bluetoothOverlayTitle: 'Imprimindo etiquetas',
  bluetoothProgress: (percent) => `${percent}% enviado — mantenha esta tela aberta.`,
  bluetoothCancel: 'Cancelar',
  bluetoothCancelled: (sent, total) =>
    `Impressão cancelada (${sent} de ${total} enviadas). Impressora desconectada.`,
  bluetoothUnsupported: 'Impressão Bluetooth requer Chrome/Edge em HTTPS ou localhost.',
  bluetoothDone: (count) =>
    `Envio de ${labels(count)} concluído e impressora desconectada. Confira o papel.`,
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
