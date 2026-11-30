import type { Furniture, FurnitureKind } from '../schemas.js';
import { BUBBLE, type TruckItem, type TruckItemCategory } from './truckLoad.js';

/** Medida em cm (largura × altura × profundidade), como em plans/truck.defaultBoxCm. */
export interface BoxSizeCm {
  width: number;
  height: number;
  depth: number;
}

/** Medida padrão para caixas sem medidas: caixa de papelão comum 40 × 30 × 55 cm. */
export const DEFAULT_BOX_CM: BoxSizeCm = { width: 40, height: 30, depth: 55 };

/** Caixa do app (estruturalmente compatível com Box de @nossa-mudanca/app-tools). */
export interface TruckBoxInput {
  code: string;
  name?: string;
  category?: string;
  dimensions?: { widthCm: number; heightCm: number; depthCm: number } | null;
  color?: string;
}

const valid = (n: number | undefined): n is number =>
  n !== undefined && Number.isFinite(n) && n > 0;

/** Caixa → item do caminhão (cm → m). Sem medidas válidas, usa `defaultBoxCm`. */
export function boxToTruckItem(
  box: TruckBoxInput,
  defaultBoxCm: BoxSizeCm = DEFAULT_BOX_CM,
): TruckItem {
  const d = box.dimensions;
  const measured = !!d && valid(d.widthCm) && valid(d.heightCm) && valid(d.depthCm);
  const width = measured ? d.widthCm : defaultBoxCm.width,
    height = measured ? d.heightCm : defaultBoxCm.height,
    depth = measured ? d.depthCm : defaultBoxCm.depth;
  // Como no appinterface: comprimento = profundidade, largura = largura, altura sempre vertical.
  const item: TruckItem = {
    id: 'box:' + box.code,
    name: box.name ?? 'Caixa ' + box.code,
    l: depth / 100,
    w: width / 100,
    h: height / 100,
    category: 'caixa',
    upright: true,
    supports: true,
    source: { type: 'box', code: box.code },
  };
  if (box.category !== undefined && box.category !== '') item.group = box.category;
  if (box.color !== undefined) item.color = box.color;
  if (!measured)
    item.note = 'Medida padrão (' + [width, height, depth].join(' × ') + ' cm): caixa sem medidas.';
  return item;
}

/** Eletrodomésticos a partir desta altura (m) aceitam caixas em cima. */
export const APPLIANCE_MIN_HEIGHT = 0.8;
/** Máximo de caixas empilhadas sobre um eletrodoméstico. */
export const APPLIANCE_BOX_STACK = 3;

const CATEGORY: Record<FurnitureKind, TruckItemCategory> = {
  furniture: 'móvel',
  appliance: 'eletro',
  bed: 'cama',
  box: 'caixa',
  electronics: 'eletro',
  fixture: 'móvel',
  decor: 'móvel',
  other: 'móvel',
};

export interface FurnitureTruckOptions {
  /** Plástico bolha em eletrodomésticos (m em cada lado). Padrão BUBBLE; 0 desliga. */
  applianceWrap?: number;
  /** Acima deste peso (kg) vai só no assoalho. Padrão 40. */
  floorOnlyKg?: number;
}

/** Móvel da planta → item do caminhão. Aceita ajustes finos por `overrides`. */
export function furnitureToTruckItem(
  f: Furniture,
  options: FurnitureTruckOptions = {},
  overrides: Partial<TruckItem> = {},
): TruckItem {
  const category = CATEGORY[f.kind];
  const standing = category === 'eletro';
  const wrap = standing ? (options.applianceWrap ?? BUBBLE) : 0;
  const item: TruckItem = {
    id: 'furniture:' + f.id,
    name: f.name,
    l: Math.max(f.w, f.d) + 2 * wrap,
    w: Math.min(f.w, f.d) + 2 * wrap,
    h: f.h + 2 * wrap,
    category,
    upright: standing,
    supports: !standing,
    source: { type: 'furniture', id: f.id },
  };
  // Eletrodoméstico de piso (geladeira, lavadora, lava-louças, fogão): aceita só caixas em cima,
  // no máximo APPLIANCE_BOX_STACK, como fazem os carregadores; o tampo vira espaço útil.
  if (f.kind === 'appliance' && f.h >= APPLIANCE_MIN_HEIGHT) {
    item.supports = true;
    item.supportOnly = 'caixa';
    item.maxBoxStack = APPLIANCE_BOX_STACK;
  }
  if (wrap > 0) {
    item.wrap = wrap;
    item.note = 'Plástico bolha ' + Math.round(wrap * 100) + ' cm.';
  }
  if (f.weightKg !== undefined) {
    item.weightKg = f.weightKg;
    if (f.weightKg >= (options.floorOnlyKg ?? 40)) item.floorOnly = true;
  }
  if (f.color !== undefined) item.color = f.color;
  return { ...item, ...overrides };
}

export interface BuildTruckItemsInput extends FurnitureTruckOptions {
  boxes?: readonly TruckBoxInput[];
  /** Móveis da planta: só entram os com transporte truck. */
  furniture?: readonly Furniture[];
  defaultBoxCm?: BoxSizeCm;
  /** Ajustes por id de móvel (ex.: { 'pdf-sala:rack': { upright: true } }). */
  overrides?: Record<string, Partial<TruckItem>>;
  /** Ids de item do caminhão a deixar de fora (ex.: 'furniture:pdf-sala:sofa', 'box:CX-001'). */
  excluded?: readonly string[];
  /** Itens extras (carrinho, rolo de plástico bolha…). */
  extra?: readonly TruckItem[];
}

/** Junta as duas fontes da carga: caixas do app e móveis da planta que vão no caminhão. */
export function buildTruckItems(input: BuildTruckItemsInput): TruckItem[] {
  const excluded = new Set(input.excluded ?? []);
  return [
    ...(input.furniture ?? [])
      .filter((f) => f.transport === 'truck')
      .map((f) => furnitureToTruckItem(f, input, input.overrides?.[f.id])),
    ...(input.boxes ?? []).map((b) => boxToTruckItem(b, input.defaultBoxCm)),
    ...(input.extra ?? []),
  ].filter((item) => !excluded.has(item.id));
}
