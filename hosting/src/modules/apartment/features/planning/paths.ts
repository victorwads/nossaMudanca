export type ApartmentTab = 'planta' | '3d' | 'moveis';

export const planningPaths = {
  root: '/apartamento',
  tab: (tab: ApartmentTab) => `/apartamento/${tab}`,
  /** Aba Móveis com o editor do móvel aberto. */
  editFurniture: (id: string) => `/apartamento/moveis?movel=${encodeURIComponent(id)}`,
};
