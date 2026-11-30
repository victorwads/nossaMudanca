export const BOX_TAB_SEGMENTS = {
  detalhes: 'details',
  itens: 'items',
  fotos: 'photos',
  audios: 'audios',
  etiqueta: 'label',
} as const;
export type BoxTab = keyof typeof BOX_TAB_SEGMENTS;

const list = '/boxes';
export const BOX_LABELS_SEGMENT = 'labels';

const box = (code: string) => `${list}/${encodeURIComponent(code)}`;

export const packingPaths = {
  list,
  /** Impressão de etiquetas em lote (seleção, cópias, Bluetooth/navegador). */
  batchLabels: `${list}/${BOX_LABELS_SEGMENT}`,
  /** Entrada da caixa; redireciona para a primeira aba (Detalhes). */
  detail: box,
  tab: (code: string, tab: BoxTab) => `${box(code)}/${BOX_TAB_SEGMENTS[tab]}`,
  item: (code: string, itemId: string) =>
    `${box(code)}/${BOX_TAB_SEGMENTS.itens}/${encodeURIComponent(itemId)}`,
};
