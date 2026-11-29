// Plano de carga do caminhão: itens e uma heurística simples de empacotamento 3D.
// Eixos do baú: x = profundidade da parede da cabine (0) até as portas, y = largura, z = altura.
// Portado do appinterface (src/truckLoad.ts), sem os itens fixos do projeto HIGH.

export type TruckItemCategory = 'eletro' | 'móvel' | 'cama' | 'caixa' | 'tábua' | 'guarda-roupa';

export type TruckItemSource = { type: 'box'; code: string } | { type: 'furniture'; id: string };

export interface TruckItem {
  id: string;
  name: string;
  /** Medidas em metros: comprimento, largura e altura na posição normal (em pé). */
  l: number;
  w: number;
  h: number;
  /** Precisa manter a altura na vertical (eletrodomésticos, armários). */
  upright: boolean;
  /** Aceita outros itens empilhados por cima. */
  supports: boolean;
  /** Pesado: vai no assoalho, nunca em cima de outro item. */
  floorOnly?: boolean;
  /** Só itens desta categoria podem ser empilhados nele (protege tampos delicados). */
  supportOnly?: TruckItemCategory;
  category: TruckItemCategory;
  note?: string;
  /** Cor da caixa (material ou conteúdo). */
  color?: string;
  /** Grupo de caixas (ex.: categoria): caixas do mesmo grupo são carregadas juntas. */
  group?: string;
  /** Peso estimado (kg), usado para ordenar: pesados primeiro, junto à cabine e embaixo. */
  weightKg?: number;
  /** Viaja deitado na maior face (estável, não tomba). */
  lieFlat?: boolean;
  /** Carregado por último, junto às portas, para ficar acessível. */
  loadLast?: boolean;
  /** Só estes ids podem ficar por cima dele. */
  allowOnTop?: string[];
  /** Vai em cima de um destes itens quando possível. */
  onTopOf?: string[];
  /** No máximo esta quantidade de caixas empilhadas sobre ele. */
  maxBoxStack?: number;
  /** Costas na parede da cabine, frente (puxadores) para as portas. */
  backToCab?: boolean;
  /** Leve: vai por cima das outras coisas. */
  preferTop?: boolean;
  /** No máximo esta quantidade de itens apoiados nele. */
  maxOnTop?: number;
  /** Formas desenhadas pelo planejador (rolo, carrinho e sua base). */
  shape?: 'roll' | 'handtruck' | 'plate';
  /** Espessura do plástico bolha somada em cada lado (m). */
  wrap?: number;
  /** Origem no app (caixa ou móvel da planta). */
  source?: TruckItemSource;
}

export interface Placement {
  item: TruckItem;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  order: number;
}

export interface Truck {
  length: number;
  width: number;
  height: number;
}
export const DEFAULT_TRUCK: Truck = { length: 4.4, width: 2.2, height: 2.5 };

/** Espessura do plástico bolha em cada lado (m). */
export const BUBBLE = 0.02;

/** No máximo esta quantidade de caixas umas sobre as outras. */
export const MAX_BOX_STACK = 4;

/** Peso (kg): o informado, ou uma estimativa pela categoria/volume. */
export function weightOf(it: TruckItem): number {
  if (it.weightKg !== undefined) return it.weightKg;
  if (it.category === 'cama') return /colch/i.test(it.id + ' ' + it.name) ? 20 : 25;
  if (it.category === 'caixa') return 12;
  if (it.category === 'guarda-roupa') return 25;
  return Math.max(2, it.l * it.w * it.h * 60);
}

type Dims = [number, number, number];

const orientations = (it: TruckItem): Dims[] => {
  if (it.lieFlat) {
    const [a = 0, b = 0, c = 0] = [it.l, it.w, it.h].sort((p, q) => q - p);
    return [
      [a, b, c],
      [b, a, c],
    ];
  }
  const all: Dims[] = it.upright
    ? [
        [it.l, it.w, it.h],
        [it.w, it.l, it.h],
      ]
    : [
        [it.l, it.w, it.h],
        [it.w, it.l, it.h],
        [it.l, it.h, it.w],
        [it.h, it.l, it.w],
        [it.w, it.h, it.l],
        [it.h, it.w, it.l],
      ];
  return all.filter(
    (o, i) => all.findIndex((p) => p.every((v, k) => Math.abs(v - (o[k] ?? 0)) < 1e-9)) === i,
  );
};

const lexLess = (a: number[], b: number[]) => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d < -1e-6) return true;
    if (d > 1e-6) return false;
  }
  return false;
};

const overlap1 = (a0: number, a1: number, b0: number, b1: number) =>
  Math.min(a1, b1) - Math.max(a0, b0);

interface Strategy {
  sort: 'volume' | 'base' | 'height' | 'length';
  score: 'depth' | 'point';
  seed?: number;
  /** Carrega camas/colchões antes de tudo (forram a parede da cabine). */
  bedsFirst?: boolean;
  /** Segunda passada: itens que sobraram numa tentativa anterior vão antes dos demais. */
  priority?: ReadonlySet<string>;
}

interface Best {
  x: number;
  y: number;
  z: number;
  o: Dims;
  score: number[];
}

/**
 * Heurística de pontos extremos construindo paredes: itens grandes/pesados primeiro, cada um
 * onde deixa a carga mais perto da cabine, depois mais baixo, depois mais à esquerda. Itens
 * empilhados precisam de ≥ 75% da base apoiada em itens que aceitam peso. `gap` é a folga
 * mantida entre vizinhos.
 */
function packWith(items: TruckItem[], truck: Truck, gap: number, strategy: Strategy) {
  const rank = (it: TruckItem) =>
    strategy.bedsFirst && it.category === 'cama'
      ? -1
      : it.category === 'eletro' || it.upright || it.lieFlat
        ? 0
        : 1;
  const key = (it: TruckItem) =>
    strategy.sort === 'base'
      ? it.l * it.w
      : strategy.sort === 'height'
        ? Math.max(it.l, it.w, it.h)
        : strategy.sort === 'length'
          ? it.l
          : it.l * it.w * it.h;
  // Variação semeada da chave de ordenação: explora outras ordens de forma determinística.
  let s = strategy.seed ?? 0;
  const rand = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  // Caixas nunca são embaralhadas: cada grupo (cor) é carregado junto.
  const jitter = new Map(
    items.map((it) => [it.id, strategy.seed && it.category !== 'caixa' ? 0.75 + rand() * 0.5 : 1]),
  );
  const jitterOf = (it: TruckItem) => jitter.get(it.id) ?? 1;
  // Grupos na ordem em que aparecem; caixas sem grupo vêm antes.
  const groups = [...new Set(items.flatMap((it) => (it.group !== undefined ? [it.group] : [])))];
  const boxKind = (it: TruckItem) => (it.group !== undefined ? groups.indexOf(it.group) + 1 : 0);
  const serial = (it: TruckItem) => Number(/(\d+)$/.exec(it.id)?.[1] ?? 0);
  // Itens do fim são colocados primeiro nas portas, reservando o espaço; a ordem de carga é
  // renumerada no final para que ainda saiam por último. Como fazem os carregadores: mais
  // pesados e maiores primeiro (geladeira, lavadora…) junto à cabine, leves por cima, caixas.
  const basePhase = (it: TruckItem) =>
    it.onTopOf
      ? -0.5
      : it.loadLast
        ? -1
        : weightOf(it) >= 40 || it.floorOnly
          ? 0
          : it.category === 'caixa'
            ? 3
            : it.preferTop
              ? 4
              : 1;
  const phase = (it: TruckItem) => {
    const p = basePhase(it);
    return p >= 0 && strategy.priority?.has(it.id) ? -0.25 : p;
  };
  // Colunas de caixas: no máximo MAX_BOX_STACK umas sobre as outras.
  const boxStack = new Map<Placement, number>();
  // Item na base de cada coluna de caixas (móvel, base do carrinho, assoalho…).
  const boxBase = new Map<Placement, TruckItem>();
  const onTop = new Map<Placement, number>();
  const sorted = [...items].sort(
    (a, b) =>
      phase(a) - phase(b) ||
      (phase(a) === 0 ? weightOf(b) - weightOf(a) : 0) ||
      rank(a) - rank(b) ||
      key(b) * jitterOf(b) - key(a) * jitterOf(a) ||
      b.l * b.w * b.h - a.l * a.w * a.h ||
      boxKind(a) - boxKind(b) ||
      serial(a) - serial(b) ||
      a.id.localeCompare(b.id),
  );
  const placed: Placement[] = [];
  const unplaced: TruckItem[] = [];
  let points: Dims[] = [[0, 0, 0]];
  const eps = 1e-6;
  let floorOnly = false;
  let current: TruckItem | null = null;
  const fits = (x: number, y: number, z: number, dx: number, dy: number, dz: number) => {
    if (x < -eps || y < -eps || z < -eps) return false;
    if (x + dx > truck.length + eps || y + dy > truck.width + eps || z + dz > truck.height + eps)
      return false;
    for (const p of placed) {
      if (
        (current?.shape === 'plate' && p.item.shape === 'handtruck') ||
        (current?.shape === 'handtruck' && p.item.shape === 'plate')
      )
        continue; // partes fixas do mesmo carrinho
      const clearance = current?.category === 'caixa' && p.item.shape === 'handtruck' ? 0 : gap;
      const ox = overlap1(x, x + dx, p.x - clearance, p.x + p.dx + clearance),
        oy = overlap1(y, y + dy, p.y - clearance, p.y + p.dy + clearance),
        oz = overlap1(z, z + dz, p.z, p.z + p.dz);
      if (ox > eps && oy > eps && oz > eps) return false;
    }
    if (z < eps) return true;
    if (floorOnly) return false;
    let supported = 0;
    for (const p of placed)
      if (Math.abs(p.z + p.dz - z) < eps) {
        const ox = overlap1(x, x + dx, p.x, p.x + p.dx),
          oy = overlap1(y, y + dy, p.y, p.y + p.dy);
        if (ox > eps && oy > eps) {
          if (!p.item.supports) return false;
          if (p.item.allowOnTop && !p.item.allowOnTop.includes(current?.id ?? '')) return false;
          if (current?.category === 'caixa') {
            const base = boxBase.get(p) ?? p.item;
            const depth = p.item.category === 'caixa' ? (boxStack.get(p) ?? 0) : 0;
            if (base.maxBoxStack !== undefined && depth >= base.maxBoxStack) return false;
          }
          if (p.item.supportOnly && current?.category !== p.item.supportOnly) return false;
          if (p.item.maxOnTop !== undefined && (onTop.get(p) ?? 0) >= p.item.maxOnTop) return false;
          if (current?.category === 'caixa' && (boxStack.get(p) ?? 0) >= MAX_BOX_STACK)
            return false;
          supported += ox * oy;
        }
      }
    return supported >= 0.75 * dx * dy;
  };
  for (const item of sorted) {
    floorOnly = !!item.floorOnly;
    current = item;
    let best: Best | null = null;
    // Carrinho preso com as costas (lado da alça) na parede lateral, junto às portas.
    if (item.shape === 'handtruck' || item.shape === 'plate') {
      const o: Dims = [item.l, item.w, item.h],
        x = truck.length - o[0],
        // A base fica na frente da estrutura (14 cm de profundidade junto à parede).
        y = truck.width - o[1] - (item.shape === 'plate' ? 0.14 : 0);
      if (fits(x, y, 0, ...o)) {
        placed.push({ item, x, y, z: 0, dx: o[0], dy: o[1], dz: o[2], order: placed.length + 1 });
        points.push([x, y - gap, 0], [x, y, o[2]]);
        continue;
      }
    }
    const onTopOf = item.onTopOf;
    const targets = onTopOf ? placed.filter((p) => onTopOf.includes(p.item.id)) : [];
    const side = Math.min(item.l, item.w);
    const candidates: Dims[] = targets.length
      ? [
          ...targets.flatMap((p): Dims[] => [
            [p.x + p.dx - side, p.y, p.z + p.dz],
            [p.x, p.y, p.z + p.dz],
            [p.x + (p.dx - side) / 2, p.y + (p.dy - side) / 2, p.z + p.dz],
          ]),
          ...points,
        ]
      : item.backToCab
        ? [0, ...placed.filter((p) => p.x < eps).map((p) => p.y + p.dy + gap)].map((y): Dims => [
            0,
            y,
            0,
          ])
        : item.loadLast
          ? [
              ...orientations(item).flatMap((o) =>
                [0, ...placed.map((p) => p.y + p.dy + gap)].map((y): Dims => [
                  truck.length - o[0],
                  y,
                  0,
                ]),
              ),
              // Se a fileira das portas estiver cheia, o ponto livre mais perto delas.
              ...points.map(([x, y]): Dims => [Math.max(x, truck.length - 1.5), y, 0]),
            ]
          : points;
    for (const [x, y, z] of candidates)
      for (const o of orientations(item)) {
        // Costas na cabine: a profundidade (w) corre ao longo do comprimento do baú.
        if (item.backToCab && Math.abs(o[0] - item.w) > eps) continue;
        if (!fits(x, y, z, ...o)) continue;
        const onTarget = targets.some(
          (p) =>
            Math.abs(p.z + p.dz - z) < eps &&
            overlap1(x, x + o[0], p.x, p.x + p.dx) > eps &&
            overlap1(y, y + o[1], p.y, p.y + p.dy) > eps,
        );
        const score = item.onTopOf
          ? [onTarget ? 0 : 1, item.shape === 'roll' ? -(x + o[0]) : x + o[0], z, y]
          : item.loadLast
            ? [-(x + o[0]), o[0] * o[1], z, y] // nas portas, menor pegada
            : item.preferTop
              ? [z > eps ? 0 : 1, x + o[0], -z, y]
              : strategy.score === 'depth'
                ? [x + o[0], z + o[2], y]
                : [x, z, y, o[0]];
        if (!best || lexLess(score, best.score)) best = { x, y, z, o, score };
      }
    if (!best && !item.loadLast && !item.backToCab) {
      // Um canto livre pode ser formado por três itens diferentes, não um ponto extremo.
      // Procura só níveis de apoio compatíveis e bordas próximas quando a busca barata falha.
      for (const o of orientations(item)) {
        const [dx, dy, dz] = o;
        const heights = new Set([
          0,
          ...(item.floorOnly ? [] : placed.filter((p) => p.item.supports).map((p) => p.z + p.dz)),
        ]);
        for (const z of heights) {
          if (z + dz > truck.height + eps) continue;
          const slice = placed.filter((p) => p.z < z + dz - eps && p.z + p.dz > z + eps);
          const bases = placed.filter((p) => p.item.supports && Math.abs(p.z + p.dz - z) < eps);
          const xs = new Set([
            0,
            truck.length - dx,
            ...slice.flatMap((p) => [p.x + p.dx + gap, p.x - gap - dx]),
            ...bases.flatMap((p) => [p.x, p.x + p.dx - dx]),
          ]);
          const ys = new Set([
            0,
            truck.width - dy,
            ...slice.flatMap((p) => [p.y + p.dy + gap, p.y - gap - dy]),
            ...bases.flatMap((p) => [p.y, p.y + p.dy - dy]),
          ]);
          for (const x of xs)
            for (const y of ys) {
              const score = [x + dx, z + dz, y];
              if ((!best || lexLess(score, best.score)) && fits(x, y, z, ...o))
                best = { x, y, z, o, score };
            }
        }
      }
    }
    if (!best) {
      unplaced.push(item);
      continue;
    }
    const [dx, dy, dz] = best.o;
    const placement: Placement = {
      item,
      x: best.x,
      y: best.y,
      z: best.z,
      dx,
      dy,
      dz,
      order: placed.length + 1,
    };
    let depth = 0,
      base: TruckItem | undefined;
    if (best.z > eps)
      for (const p of placed)
        if (
          Math.abs(p.z + p.dz - best.z) < eps &&
          overlap1(best.x, best.x + dx, p.x, p.x + p.dx) > eps &&
          overlap1(best.y, best.y + dy, p.y, p.y + p.dy) > eps
        ) {
          onTop.set(p, (onTop.get(p) ?? 0) + 1);
          depth = Math.max(depth, boxStack.get(p) ?? 0);
          base ??= boxBase.get(p) ?? (p.item.category === 'caixa' ? undefined : p.item);
        }
    if (item.category === 'caixa') {
      boxStack.set(placement, depth + 1);
      if (base) boxBase.set(placement, base);
    }
    placed.push(placement);
    points.push(
      [best.x + dx + gap, best.y, best.z],
      [best.x, best.y + dy + gap, best.z],
      [best.x, best.y, best.z + dz],
      [best.x + dx + gap, 0, 0],
      [best.x, best.y + dy + gap, 0],
      [best.x + dx + gap, best.y, 0],
    );
    points = points
      .filter(
        ([x, y, z]) => x < truck.length - eps && y < truck.width - eps && z < truck.height - eps,
      )
      .filter(
        (p, i, all) =>
          all.findIndex((q) => q.every((v, k) => Math.abs(v - (p[k] ?? 0)) < eps)) === i,
      )
      .sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);
  }
  // Renumera: itens das portas são carregados por último.
  const ordered = [
    ...placed.filter((p) => !p.item.loadLast),
    ...placed.filter((p) => p.item.loadLast && p.item.shape !== 'roll'),
    ...placed.filter((p) => p.item.shape === 'roll'),
  ];
  ordered.forEach((p, i) => (p.order = i + 1));
  return { placed: ordered, unplaced };
}

export interface PackResult {
  placed: Placement[];
  unplaced: TruckItem[];
  itemsVolume: number;
  placedVolume: number;
  truckVolume: number;
  usedLength: number;
}

/**
 * Empacota os itens no baú tentando várias estratégias. Prefere: mais volume carregado,
 * depois (a cada 10 cm) a carga mais curta, depois os mais pesados perto da cabine e embaixo.
 */
export function packTruck(
  items: TruckItem[],
  truck: Truck = DEFAULT_TRUCK,
  gap = 0.02,
): PackResult {
  const volume = (it: TruckItem) => it.l * it.w * it.h;
  type Run = ReturnType<typeof packWith>;
  let bestRun: Run | null = null;
  const rate = (r: Run) => [
    -Math.round(r.placed.reduce((s, p) => s + volume(p.item), 0) * 1000),
    Math.round(r.placed.reduce((m, p) => Math.max(m, p.x + p.dx), 0) * 10),
    r.placed.reduce((s, p) => s + weightOf(p.item) * (p.x + p.dx / 2 + 0.5 * p.z), 0),
  ];
  search: for (const sort of ['base', 'volume', 'height', 'length'] as const)
    for (const score of ['point', 'depth'] as const)
      for (const seed of [0, 1, 2, 3])
        for (const bedsFirst of [true, false]) {
          const run = packWith(items, truck, gap, { sort, score, seed, bedsFirst });
          if (!bestRun || lexLess(rate(run), rate(bestRun))) bestRun = run;
          if (!run.unplaced.length) break search;
        }
  // Segunda passada: os itens que sobraram entram primeiro (acumulando a cada rodada), com a
  // mesma estratégia e com as outras ordenações; fica a melhor carga.
  if (bestRun?.unplaced.length) {
    const priority = new Set<string>();
    for (let round = 0; round < 3 && bestRun.unplaced.length; round++) {
      const before: Run = bestRun;
      for (const it of before.unplaced) priority.add(it.id);
      for (const sort of ['base', 'volume', 'height', 'length'] as const)
        for (const score of ['point', 'depth'] as const) {
          const run = packWith(items, truck, gap, { sort, score, priority: new Set(priority) });
          if (lexLess(rate(run), rate(bestRun))) bestRun = run;
        }
      if (bestRun === before) break;
    }
  }
  const { placed, unplaced } = bestRun ?? { placed: [], unplaced: [...items] };
  return {
    placed,
    unplaced,
    itemsVolume: items.reduce((s, it) => s + volume(it), 0),
    placedVolume: placed.reduce((s, p) => s + volume(p.item), 0),
    truckVolume: truck.length * truck.width * truck.height,
    usedLength: placed.reduce((m, p) => Math.max(m, p.x + p.dx), 0),
  };
}
