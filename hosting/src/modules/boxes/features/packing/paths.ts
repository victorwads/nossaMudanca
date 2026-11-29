export const packingPaths = {
  list: '/caixas',
  detail: (code: string) => `/caixas/${encodeURIComponent(code)}`,
};
