export const truckTabs = ['3d', 'configuration', 'cargo'] as const;
export type TruckTab = (typeof truckTabs)[number];
export const planningPaths = { plan: '/transport', tab: (tab: TruckTab) => `/transport/${tab}` };

/** Fases de origem da carga (links dos estados vazios). */
export const sourcePaths = { boxes: '/boxes', apartment: '/home' };
