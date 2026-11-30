export const APARTMENT_TAB_SEGMENTS = {
  planta: 'floor-plan',
  '3d': '3d',
  moveis: 'furniture',
} as const;
export type ApartmentTab = keyof typeof APARTMENT_TAB_SEGMENTS;

const root = '/home';

export const planningPaths = {
  root,
  tab: (tab: ApartmentTab) => `${root}/${APARTMENT_TAB_SEGMENTS[tab]}`,
  /** Aba Móveis com o editor do móvel aberto. */
  editFurniture: (id: string) =>
    `${root}/${APARTMENT_TAB_SEGMENTS.moveis}?movel=${encodeURIComponent(id)}`,
};
