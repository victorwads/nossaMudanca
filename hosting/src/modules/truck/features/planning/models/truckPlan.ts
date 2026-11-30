import {
  buildTruckItems,
  boxToTruckItem,
  furnitureToTruckItem,
  DEFAULT_BOX_CM,
  DEFAULT_TRUCK,
  weightOf,
  type BoxSizeCm,
  type Furniture,
  type PackResult,
  type Placement,
  type Truck,
  type TruckBoxInput,
  type TruckItem,
  type TruckItemCategory,
} from '@nossa-mudanca/planner-core';

export type TruckPresetId = 'small' | 'medium' | 'large' | 'custom';

/** Tamanhos internos aproximados do baú (m). O médio é o DEFAULT_TRUCK (3/4). */
export const TRUCK_PRESETS: Record<Exclude<TruckPresetId, 'custom'>, Truck> = {
  small: { length: 3, width: 1.8, height: 1.9 },
  medium: DEFAULT_TRUCK,
  large: { length: 6.5, width: 2.45, height: 2.6 },
};

export const PRESET_IDS: readonly TruckPresetId[] = ['small', 'medium', 'large', 'custom'];

export interface TruckConfig {
  preset: TruckPresetId;
  truck: Truck;
  defaultBoxCm: BoxSizeCm;
}

export const DEFAULT_TRUCK_CONFIG: TruckConfig = {
  preset: 'medium',
  truck: DEFAULT_TRUCK,
  defaultBoxCm: DEFAULT_BOX_CM,
};

/** Resultado salvo do último cálculo. */
export interface SavedLoad {
  computedAt: string;
  /** Assinatura dos itens e do caminhão usados; diferente da atual = carga desatualizada. */
  signature: string;
  truck: Truck;
  placements: Placement[];
  unplaced: TruckItem[];
}

/** Plano `moves/{moveId}/plans/truck`. */
export interface TruckPlan {
  config: TruckConfig;
  load: SavedLoad | null;
}

/** Fontes da carga: caixas da mudança e móveis do plano do apartamento (null = sem plano). */
export interface TruckSources {
  boxes: TruckBoxInput[];
  carBoxes: TruckBoxInput[];
  furniture: Furniture[] | null;
}

export function presetOf(truck: Truck): TruckPresetId {
  const same = (a: Truck, b: Truck) =>
    Math.abs(a.length - b.length) < 1e-6 &&
    Math.abs(a.width - b.width) < 1e-6 &&
    Math.abs(a.height - b.height) < 1e-6;
  for (const id of ['small', 'medium', 'large'] as const)
    if (same(TRUCK_PRESETS[id], truck)) return id;
  return 'custom';
}

const hasDimensions = (box: TruckBoxInput) =>
  !!box.dimensions &&
  [box.dimensions.widthCm, box.dimensions.heightCm, box.dimensions.depthCm].every(
    (n) => Number.isFinite(n) && n > 0,
  );

export interface SourceSummary {
  boxes: number;
  measuredBoxes: number;
  /** Móveis do plano que vão no caminhão (sem as caixas da planta). */
  furniture: number;
  hasApartmentPlan: boolean;
}

export function summarizeSources(
  sources: TruckSources,
  items: readonly TruckItem[],
): SourceSummary {
  return {
    boxes: sources.boxes.length,
    measuredBoxes: sources.boxes.filter(hasDimensions).length,
    furniture: items.filter((item) => item.source?.type === 'furniture').length,
    hasApartmentPlan: sources.furniture !== null,
  };
}

/** Itens da carga: caixas (padrão para as sem medidas) + móveis com transporte truck. */
export function truckItemsFor(sources: TruckSources, config: TruckConfig): TruckItem[] {
  return buildTruckItems({
    boxes: sources.boxes,
    // Caixas da planta (kind box) não entram pelo plano, para não contar duas vezes.
    furniture: (sources.furniture ?? []).filter((f) => f.kind !== 'box'),
    defaultBoxCm: config.defaultBoxCm,
  });
}

/** Área de triagem, não simulação de capacidade do carro. Sem acréscimo de plástico bolha. */
export function carItemsFor(sources: TruckSources, config: TruckConfig): TruckItem[] {
  return [
    ...(sources.furniture ?? [])
      .filter((f) => f.transport === 'car' && f.kind !== 'box')
      .map((f) => furnitureToTruckItem(f, { applianceWrap: 0 })),
    ...sources.carBoxes.map((box) => boxToTruckItem(box, config.defaultBoxCm)),
  ];
}

export function carCargoLayout(items: readonly TruckItem[]) {
  const gap = 0.2;
  const columns = Math.max(1, Math.ceil(Math.sqrt(items.length)));
  const cellWidth = Math.max(0.8, ...items.map((item) => item.l + gap));
  const cellDepth = Math.max(0.8, ...items.map((item) => item.w + gap));
  const width = columns * cellWidth;
  const depth = Math.max(1, Math.ceil(items.length / columns)) * cellDepth;
  const height = Math.max(0.3, ...items.map((item) => item.h));
  return {
    width,
    depth,
    height,
    positions: items.map((item, i) => ({
      item,
      x: ((i % columns) + 0.5) * cellWidth,
      z: (Math.floor(i / columns) + 0.5) * cellDepth,
    })),
    volume: items.reduce((total, item) => total + volume(item), 0),
  };
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** Muda quando as regras de empacotamento mudam: cargas salvas antes aparecem desatualizadas. */
const LOAD_RULES_VERSION = 'rules-3';

/** Identifica itens + caminhão; muda quando algo que afeta o cálculo muda. */
export function loadSignature(items: readonly TruckItem[], truck: Truck): string {
  const parts = items
    .map((it) => [it.id, r3(it.l), r3(it.w), r3(it.h), it.weightKg ?? ''].join(':'))
    .sort();
  return [LOAD_RULES_VERSION, r3(truck.length), r3(truck.width), r3(truck.height), ...parts].join(
    '|',
  );
}

export function toSavedLoad(
  result: Pick<PackResult, 'placed' | 'unplaced'>,
  items: readonly TruckItem[],
  truck: Truck,
  computedAt: string,
): SavedLoad {
  return {
    computedAt,
    signature: loadSignature(items, truck),
    truck,
    placements: result.placed,
    unplaced: result.unplaced,
  };
}

const volume = (it: TruckItem) => it.l * it.w * it.h;

export interface LoadStats {
  placedCount: number;
  unplacedCount: number;
  /** 0..1: volume carregado / volume do baú. */
  occupancy: number;
  placedVolume: number;
  truckVolume: number;
  /** Peso estimado do que foi carregado (kg). */
  weightKg: number;
  /** Comprimento usado a partir da cabine (m). */
  usedLength: number;
}

export function loadStats(load: SavedLoad): LoadStats {
  const truckVolume = load.truck.length * load.truck.width * load.truck.height;
  const placedVolume = load.placements.reduce((s, p) => s + volume(p.item), 0);
  return {
    placedCount: load.placements.length,
    unplacedCount: load.unplaced.length,
    occupancy: truckVolume > 0 ? placedVolume / truckVolume : 0,
    placedVolume,
    truckVolume,
    weightKg: load.placements.reduce((s, p) => s + weightOf(p.item), 0),
    usedLength: load.placements.reduce((m, p) => Math.max(m, p.x + p.dx), 0),
  };
}

export type ItemKind = 'box' | 'furniture' | 'appliance';

export function itemKind(item: TruckItem): ItemKind {
  if (item.category === 'caixa') return 'box';
  return item.category === 'eletro' ? 'appliance' : 'furniture';
}

/** Cores por tipo (como no appinterface). */
export const CATEGORY_COLORS: Record<TruckItemCategory, string> = {
  eletro: '#9fb7c4',
  móvel: '#a5734f',
  cama: '#a7b89a',
  caixa: '#e8c77f',
  tábua: '#d8c29d',
  'guarda-roupa': '#8d755e',
};

/**
 * Placement (x = cabine→portas, y = largura, z = altura) → caixa da cena 3D
 * (x à direita, y para cima, z para a frente), com posição no centro da base.
 */
export function placementToScene(p: Placement) {
  return {
    id: p.item.id,
    position: [p.x + p.dx / 2, p.z, p.y + p.dy / 2] as const,
    size: { width: p.dx, height: p.dz, depth: p.dy },
    color: CATEGORY_COLORS[p.item.category],
  };
}

export function truckToScene(truck: Truck) {
  return {
    id: 'truck',
    position: [truck.length / 2, 0, truck.width / 2] as const,
    size: { width: truck.length, height: truck.height, depth: truck.width },
  };
}

export type MeasureInput = Record<'a' | 'b' | 'c', string>;

/** Três números positivos digitados (vírgula ou ponto); null quando algum é inválido. */
export function parseMeasures(input: MeasureInput): [number, number, number] | null {
  const values = [input.a, input.b, input.c].map((v) => Number(v.trim().replace(',', '.')));
  if (!values.every((v) => Number.isFinite(v) && v > 0)) return null;
  return values as [number, number, number];
}

export const cm = (m: number) => Math.round(m * 100);
