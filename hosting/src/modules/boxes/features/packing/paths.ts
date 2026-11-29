export type BoxTab = 'detalhes' | 'itens' | 'fotos' | 'audios' | 'etiqueta';

const box = (code: string) => `/caixas/${encodeURIComponent(code)}`;

export const packingPaths = {
  list: '/caixas',
  /** Entrada da caixa; redireciona para a primeira aba (Detalhes). */
  detail: box,
  tab: (code: string, tab: BoxTab) => `${box(code)}/${tab}`,
  item: (code: string, itemId: string) => `${box(code)}/itens/${encodeURIComponent(itemId)}`,
};
