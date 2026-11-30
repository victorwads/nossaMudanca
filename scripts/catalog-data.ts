import type {
  CatalogMaterial,
  CatalogModel,
} from '../hosting/src/shared/catalog/types.ts';
import type { Viewer3DPart } from '../hosting/src/shared/design-system/viewer3d/types.ts';

function material(
  id: string,
  name: string,
  nameEn: string,
  category: CatalogMaterial['category'],
  color: string,
  roughness: number,
  metalness: number,
  extra: Partial<
    Pick<CatalogMaterial, 'transmission' | 'ior' | 'sheen' | 'clearcoat'>
  > = {},
): CatalogMaterial {
  return {
    id,
    name,
    nameEn,
    category,
    type: 'pbr',
    color,
    roughness,
    metalness,
    ...extra,
  };
}

// Physical looks adapted from appinterface/src/realisticRender.ts (furniture only).
export const materials = [
  material(
    'clear-glass',
    'Vidro transparente',
    'Clear glass',
    'glass',
    '#ffffff',
    0.015,
    0,
    { transmission: 1, ior: 1.5 },
  ),
  material(
    'smoked-glass',
    'Vidro fumê',
    'Smoked glass',
    'glass',
    '#8d9499',
    0.09,
    0.1,
    { transmission: 0.82, ior: 1.5, clearcoat: 0.5 },
  ),
  material(
    'wood',
    'Madeira natural',
    'Natural wood',
    'wood',
    '#b99f7e',
    0.5,
    0,
    { clearcoat: 0.12 },
  ),
  material('bamboo', 'Bambu', 'Bamboo', 'wood', '#c09b68', 0.46, 0, {
    clearcoat: 0.14,
  }),
  material(
    'black-wood',
    'Laminado preto',
    'Black laminate',
    'wood',
    '#383735',
    0.66,
    0,
  ),
  material(
    'linen',
    'Tecido cru',
    'Natural linen',
    'fabric',
    '#e5e3d6',
    0.95,
    0,
    { sheen: 0.6 },
  ),
  material(
    'blue-fabric',
    'Tecido azul',
    'Blue fabric',
    'fabric',
    '#788ea8',
    0.94,
    0,
    { sheen: 0.6 },
  ),
  material(
    'brushed-steel',
    'Inox escovado',
    'Brushed steel',
    'metal',
    '#bbc3c7',
    0.29,
    0.85,
  ),
  material('chrome', 'Cromado', 'Chrome', 'metal', '#c6c8c9', 0.16, 0.94),
  material(
    'graphite',
    'Grafite fosco',
    'Matte graphite',
    'metal',
    '#454647',
    0.73,
    0.1,
  ),
];

const part = (
  slot: string,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  radius?: number,
): Viewer3DPart => ({
  slot,
  center: [x, y, z],
  size: { width, height, depth },
  ...(radius === undefined ? {} : { radius }),
});

const legs = (slot: string, y: number, height: number, w = 0.07, d = 0.07) =>
  [-0.43, 0.43].flatMap((x) =>
    [-0.43, 0.43].map((z) => part(slot, x, y, z, w, height, d)),
  );

function model(
  id: string,
  name: string,
  nameEn: string,
  [w, d, h]: [number, number, number],
  slots: Record<string, string>,
  parts: Viewer3DPart[],
): CatalogModel {
  return {
    id,
    kind: id,
    name,
    nameEn,
    defaultDims: { w, d, h },
    materialSlots: Object.entries(slots).map(([slot, defaultMaterialId]) => ({
      slot,
      defaultMaterialId,
    })),
    parts,
  };
}

// appinterface has no GLB files; these normalized shapes are always sized by the plan.
export const models = [
  model(
    'sofa',
    'Sofá',
    'Sofa',
    [2.25, 0.9, 0.85],
    { upholstery: 'linen', feet: 'wood' },
    [
      ...legs('feet', 0.06, 0.12),
      part('upholstery', 0, 0.24, 0, 1, 0.24, 1, 0.04),
      part('upholstery', 0, 0.67, -0.38, 0.86, 0.66, 0.24, 0.05),
      ...[-1, 1].flatMap((side) => [
        part('upholstery', 0.42 * side, 0.49, 0.03, 0.16, 0.4, 0.94, 0.035),
        part('upholstery', 0.168 * side, 0.41, 0.04, 0.33, 0.16, 0.75, 0.035),
      ]),
    ],
  ),
  model(
    'bed',
    'Cama',
    'Bed',
    [1.4, 1.95, 1.0],
    { frame: 'wood', mattress: 'linen', pillows: 'blue-fabric' },
    [
      ...legs('frame', 0.09, 0.18),
      part('frame', 0, 0.23, 0.035, 1, 0.13, 0.93, 0.02),
      part('frame', 0, 0.5, -0.46, 1, 1, 0.08, 0.018),
      part('mattress', 0, 0.4, 0.035, 0.97, 0.22, 0.9, 0.045),
      ...[-0.24, 0.24].map((x) =>
        part('pillows', x, 0.55, -0.265, 0.4, 0.12, 0.24, 0.05),
      ),
    ],
  ),
  model(
    'table',
    'Mesa',
    'Table',
    [1.45, 0.8, 0.74],
    { top: 'bamboo', legs: 'graphite' },
    [...legs('legs', 0.46, 0.92), part('top', 0, 0.96, 0, 1, 0.08, 1, 0.02)],
  ),
  model(
    'chair',
    'Cadeira',
    'Chair',
    [0.46, 0.53, 0.91],
    { frame: 'wood', upholstery: 'blue-fabric' },
    [
      ...legs('frame', 0.24, 0.48, 0.09, 0.09),
      part('upholstery', 0, 0.49, 0, 1, 0.12, 1, 0.045),
      ...[-0.43, 0.43].map((x) =>
        part('frame', x, 0.75, -0.43, 0.09, 0.5, 0.09),
      ),
      part('upholstery', 0, 0.84, -0.42, 0.89, 0.32, 0.16, 0.045),
    ],
  ),
  model(
    'wardrobe',
    'Armário',
    'Wardrobe',
    [1.55, 0.58, 2.0],
    { frame: 'wood', doors: 'black-wood', handles: 'chrome' },
    [
      part('frame', 0, 0.5, -0.045, 1, 1, 0.91, 0.018),
      ...[-1, 1].flatMap((side) => [
        part('doors', 0.246 * side, 0.51, 0.422, 0.484, 0.92, 0.045, 0.01),
        part('handles', 0.06 * side, 0.53, 0.47, 0.018, 0.12, 0.045, 0.008),
      ]),
    ],
  ),
  model(
    'refrigerator',
    'Geladeira',
    'Refrigerator',
    [0.7, 0.7, 1.8],
    { body: 'graphite', doors: 'brushed-steel', handles: 'chrome' },
    [
      part('body', 0, 0.5, -0.065, 1, 1, 0.87, 0.035),
      part('doors', 0, 0.396, 0.415, 0.986, 0.76, 0.11, 0.024),
      part('doors', 0, 0.89, 0.415, 0.986, 0.213, 0.11, 0.024),
      part('handles', -0.37, 0.65, 0.474, 0.065, 0.17, 0.05, 0.018),
      part('handles', -0.37, 0.864, 0.474, 0.065, 0.12, 0.05, 0.018),
    ],
  ),
  model(
    'tv',
    'TV',
    'TV',
    [1.23, 0.23, 0.72],
    { body: 'graphite', screen: 'smoked-glass' },
    [
      part('body', 0, 0.56, -0.02, 1, 0.88, 0.23, 0.015),
      part('screen', 0, 0.56, 0.117, 0.978, 0.858, 0.05, 0.012),
      ...[-0.35, 0.35].flatMap((x) => [
        part('body', x, 0.095, -0.035, 0.035, 0.15, 0.15),
        part('body', x, 0.025, 0, 0.057, 0.05, 1, 0.018),
      ]),
    ],
  ),
];
