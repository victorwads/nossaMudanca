export const APARTMENT_TAB_SEGMENTS = {
  planta: 'floor-plan',
  '3d': '3d',
  moveis: 'furniture',
  catalogo: 'catalog',
} as const;
export type ApartmentTab = keyof typeof APARTMENT_TAB_SEGMENTS;

const root = '/home';
const furniture = `${root}/${APARTMENT_TAB_SEGMENTS.moveis}`;

export const planningPaths = {
  root,
  tab: (tab: ApartmentTab) => `${root}/${APARTMENT_TAB_SEGMENTS[tab]}`,
  editFurniture: (id: string) => `${furniture}/${encodeURIComponent(id)}`,
  newFurniture: `${furniture}/new`,
};
