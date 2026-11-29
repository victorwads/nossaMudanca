export type BoxTab = 'detalhes' | 'itens' | 'fotos' | 'audios' | 'etiqueta';

const box = (code: string) => `/caixas/${encodeURIComponent(code)}`;

export const packingPaths = {
  list: '/caixas',
  /** Impressão de etiquetas em lote (seleção, cópias, Bluetooth/navegador). */
  batchLabels: '/caixas/etiquetas',
  /** Entrada da caixa; redireciona para a primeira aba (Detalhes). */
  detail: box,
  tab: (code: string, tab: BoxTab) => `${box(code)}/${tab}`,
  item: (code: string, itemId: string) => `${box(code)}/itens/${encodeURIComponent(itemId)}`,
};
