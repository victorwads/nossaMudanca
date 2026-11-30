export const materialCategories = [
  "glass",
  "wood",
  "fabric",
  "metal",
  "other",
] as const;
export type MaterialCategory = (typeof materialCategories)[number];
export interface PhysicalSurface {
  color: string;
  roughness: number;
  metalness: number;
  transmission: number;
  ior: number;
  thickness: number;
  opacity: number;
  clearcoat: number;
  clearcoatRoughness: number;
  sheen: number;
  sheenRoughness: number;
  specularIntensity: number;
  normalStrength: number;
}
type Maps = { map?: string; normalMap?: string; roughnessMap?: string };
export interface RegisteredMaterial extends PhysicalSurface {
  id: string;
  name: string;
  nameEn: string;
  category: MaterialCategory;
  type: "textured" | "tintable";
  maps?: Maps;
  thumbnail: string;
}
function material(
  id: string,
  name: string,
  nameEn: string,
  category: MaterialCategory,
  color: string,
  roughness: number,
  pbr: Partial<PhysicalSurface> = {},
  maps?: Maps,
  type: RegisteredMaterial["type"] = "tintable",
): RegisteredMaterial {
  return {
    id,
    name,
    nameEn,
    category,
    type,
    color,
    roughness,
    metalness: 0,
    transmission: 0,
    ior: 1.5,
    thickness: 0,
    opacity: 1,
    clearcoat: 0,
    clearcoatRoughness: 0,
    sheen: 0,
    sheenRoughness: 0.8,
    specularIntensity: 1,
    normalStrength: 1,
    ...pbr,
    ...(maps ? { maps } : {}),
    thumbnail: `/materials/swatches/${id}.webp`,
  };
}
const albedo = (id: string) => ({ map: `/materials/${id}.webp` });
// Physical looks from realisticRender.ts and the furniture/packing geometry in appinterface. Floors are separate.
export const materials: readonly RegisteredMaterial[] = [
  material(
    "clear-glass",
    "Vidro transparente",
    "Clear glass",
    "glass",
    "#ffffff",
    0.015,
    { transmission: 1, ior: 1.52 },
  ),
  material(
    "smoked-glass",
    "Vidro fumê",
    "Smoked glass",
    "glass",
    "#8d9499",
    0.09,
    { transmission: 0.82, clearcoat: 0.5, thickness: 0.006 },
  ),
  material(
    "mirrored-glass",
    "Vidro escuro espelhado",
    "Dark mirrored glass",
    "glass",
    "#32383d",
    0.09,
    { metalness: 0.52, clearcoat: 0.5 },
  ),
  material("mirror", "Espelho", "Mirror", "glass", "#f4f7f8", 0.005, {
    metalness: 1,
  }),
  material(
    "screen-glass",
    "Vidro de tela",
    "Display glass",
    "glass",
    "#161819",
    0.06,
    { clearcoat: 1, clearcoatRoughness: 0.03 },
  ),
  material(
    "wood",
    "Madeira natural",
    "Natural wood",
    "wood",
    "#b99f7e",
    0.5,
    { clearcoat: 0.12 },
    albedo("wood"),
    "textured",
  ),
  material(
    "bamboo",
    "Bambu",
    "Bamboo",
    "wood",
    "#c09b68",
    0.46,
    { clearcoat: 0.14 },
    albedo("bamboo"),
    "textured",
  ),
  material(
    "black-wood",
    "Laminado preto",
    "Black laminate",
    "wood",
    "#383735",
    0.66,
    {},
    albedo("black-wood"),
    "textured",
  ),
  material(
    "varnished-wood",
    "Madeira envernizada",
    "Varnished wood",
    "wood",
    "#c4a37e",
    0.55,
    { clearcoat: 0.15, clearcoatRoughness: 0.4 },
    albedo("wood"),
  ),
  material("lacquer", "Laca", "Lacquer", "wood", "#f2eee4", 0.44, {
    clearcoat: 0.1,
  }),
  material(
    "linen",
    "Tecido cru",
    "Natural linen",
    "fabric",
    "#e5e3d6",
    0.95,
    { sheen: 0.6 },
    albedo("weave"),
  ),
  material(
    "blue-fabric",
    "Tecido azul",
    "Blue fabric",
    "fabric",
    "#788ea8",
    0.95,
    { sheen: 0.6 },
    albedo("weave"),
    "textured",
  ),
  material(
    "leather",
    "Couro",
    "Leather",
    "fabric",
    "#715543",
    0.76,
    {},
    albedo("black-wood"),
  ),
  material(
    "brushed-steel",
    "Inox escovado",
    "Brushed stainless steel",
    "metal",
    "#bbc3c7",
    0.29,
    { metalness: 0.85 },
    albedo("brushed-steel"),
    "textured",
  ),
  material("chrome", "Cromado", "Chrome", "metal", "#c6c8c9", 0.16, {
    metalness: 0.94,
  }),
  material(
    "satin-metal",
    "Metal acetinado",
    "Satin metal",
    "metal",
    "#a0a9ac",
    0.28,
    { metalness: 0.85 },
  ),
  material(
    "painted-metal",
    "Metal pintado",
    "Painted metal",
    "metal",
    "#f0efeb",
    0.53,
    { metalness: 0.04 },
  ),
  material(
    "enameled-metal",
    "Metal esmaltado",
    "Enameled metal",
    "metal",
    "#dde0df",
    0.42,
    { metalness: 0.45, clearcoat: 0.25, clearcoatRoughness: 0.3 },
  ),
  material(
    "graphite",
    "Grafite fosco",
    "Matte graphite",
    "metal",
    "#454647",
    0.73,
    { metalness: 0.1 },
  ),
  material(
    "ceramic",
    "Cerâmica esmaltada",
    "Glazed ceramic",
    "other",
    "#f4f4ed",
    0.15,
    { clearcoat: 0.8, clearcoatRoughness: 0.08 },
  ),
  material(
    "matte-plastic",
    "Plástico fosco",
    "Matte plastic",
    "other",
    "#505352",
    0.68,
  ),
  material(
    "plastic",
    "Plástico acetinado",
    "Satin plastic",
    "other",
    "#d7d8d4",
    0.42,
  ),
  material(
    "glossy-plastic",
    "Plástico brilhante",
    "Glossy plastic",
    "other",
    "#242525",
    0.18,
    { clearcoat: 0.5 },
  ),
  material(
    "translucent-plastic",
    "Plástico translúcido",
    "Translucent plastic",
    "other",
    "#d3ebfa",
    0.12,
    { transmission: 0.98, ior: 1.47 },
  ),
  material(
    "bubble-wrap",
    "Plástico bolha",
    "Bubble wrap",
    "other",
    "#e4efed",
    0.25,
    { transmission: 0.88, ior: 1.47, normalStrength: 0.65 },
    {
      map: "/materials/bubble-wrap.webp",
      normalMap: "/materials/bubble-wrap-normal.webp",
    },
  ),
  material("water", "Água", "Water", "other", "#8dc4d0", 0.08, {
    transmission: 0.7,
    ior: 1.333,
    thickness: 0.01,
  }),
  material(
    "cardboard",
    "Papelão",
    "Cardboard",
    "other",
    "#be9565",
    0.82,
    {},
    {
      map: "/materials/cardboard.webp",
      roughnessMap: "/materials/cardboard-roughness.webp",
    },
  ),
  material(
    "packing-tape",
    "Fita de embalagem",
    "Packing tape",
    "other",
    "#a8753f",
    0.32,
    { clearcoat: 0.6, clearcoatRoughness: 0.19 },
  ),
  material(
    "granules",
    "Grânulos",
    "Granules",
    "other",
    "#c6b8a3",
    0.98,
    {},
    albedo("black-wood"),
  ),
];
const byId = new Map(materials.map((entry) => [entry.id, entry]));
/** Public registry view: scene lengths are meters; optical ratios are dimensionless. */
export function encodeMaterial(material: RegisteredMaterial) {
  const { ior, thickness, maps, ...properties } = material;
  return { ...properties, indexOfRefraction: ior, thicknessMeters: thickness,
    ...(maps ? { maps: { ...(maps.map ? { color: maps.map } : {}), ...(maps.normalMap ? { normal: maps.normalMap } : {}), ...(maps.roughnessMap ? { roughness: maps.roughnessMap } : {}) } } : {}),
  };
}
export function getMaterial(id: string) {
  return byId.get(id);
}
export function materialColor(material: RegisteredMaterial, color?: string) {
  return material.type === "tintable" && color && /^#[0-9a-f]{6}$/i.test(color)
    ? color
    : material.color;
}
