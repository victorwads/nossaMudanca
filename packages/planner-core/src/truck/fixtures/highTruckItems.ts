// Carga do projeto HIGH do appinterface (truckItems de src/truckLoad.ts) como dado de teste:
// garante que a heurística portada continua resolvendo o caso real.
import { BUBBLE, type TruckItem } from '../truckLoad.js';

export const PURCHASED_BOX = { width: 0.28, height: 0.38, depth: 0.5 };
export const EXISTING_BOX = { width: 0.4, height: 0.3, depth: 0.55 };
export const ROBOT_BOX = { width: 0.4, height: 0.41, depth: 0.37 };
export const PLANNED = [3, 4, 7, 8, 11, 12, 14];
export const BOX_KINDS = [
  { id: 'cozinha', label: 'cozinha', color: '#2fa64a' },
  { id: 'eletro', label: 'eletroportáteis', color: '#2864d7' },
  { id: 'cacareco', label: 'cacarecos', color: '#f4771e' },
  { id: 'unassigned', label: 'sem destino definido', color: '#8c9aa7' },
];
export type Assignments = Partial<Record<'cozinha' | 'eletro' | 'cacareco', number>>;

const WEIGHTS: Record<string, number> = {
  geladeira: 110,
  lavadora: 70,
  'lava-loucas': 55,
  'movel-cozinha': 45,
  rack: 35,
  sofa: 45,
  fogao: 30,
  'armario-superior': 15,
  'micro-ondas': 12,
  esteira: 30,
};
const WRAPPED =
  /^(geladeira|lavadora|lava-loucas|fogao|micro-ondas|movel-cozinha|armario-superior|rack|mesa-escritorio-\d|mesinha-\d|cadeira-\d)$/;

export function highTruckItems(options: {
  wardrobe: boolean;
  boxAssignments?: Assignments;
  excluded?: string[];
}): TruckItem[] {
  const items: TruckItem[] = [];
  const push = (
    id: string,
    name: string,
    l: number,
    w: number,
    h: number,
    category: TruckItem['category'],
    upright: boolean,
    supports: boolean,
  ) => items.push({ id, name, l, w, h, category, upright, supports });
  const heavy = new Set([
    'geladeira',
    'lavadora',
    'lava-loucas',
    'fogao',
    'movel-cozinha',
    'sofa',
    'cadeira-1',
    'cadeira-2',
  ]);
  push('geladeira', 'Geladeira Samsung side-by-side', 0.91, 0.87, 1.8, 'eletro', true, false);
  push('lavadora', 'Lavadora LG grafite', 0.6, 0.66, 0.85, 'eletro', true, true);
  push(
    'lava-loucas',
    'Lava-louças Electrolux + móvel + cooktop',
    0.74,
    0.63,
    0.94,
    'eletro',
    true,
    false,
  );
  push('fogao', 'Fogão provisório', 0.6, 0.51, 0.91, 'eletro', true, false);
  push('micro-ondas', 'Micro-ondas Electrolux', 0.56, 0.34, 0.38, 'eletro', true, false);
  push('movel-cozinha', 'Móvel de cozinha 201,5 cm', 2.015, 0.54, 0.85, 'móvel', true, true);
  push('armario-superior', 'Armário superior', 0.66, 0.41, 0.73, 'móvel', false, true);
  push('sofa', 'Sofá', 2.08, 0.9, 0.9, 'móvel', true, false);
  push('estante', 'Estante aberta de madeira mel', 0.8, 0.32, 1.7, 'móvel', true, false);
  push('rack', 'Rack 160 × 44 × 64 cm', 1.6, 0.44, 0.64, 'móvel', false, true);
  for (const n of [1, 2])
    push(
      'mesa-escritorio-' + n,
      'Mesa de escritório ' + n + ' · tampo sem pés',
      1.21,
      0.64,
      0.08,
      'móvel',
      false,
      true,
    );
  for (const n of [1, 2])
    push('cadeira-' + n, 'Cadeira de rodinha ' + n, 0.62, 0.62, 0.99, 'móvel', true, false);
  for (const n of [1, 2, 3])
    push('mesinha-' + n, 'Mesinha de cabeceira ' + n, 0.3, 0.2, 0.4, 'móvel', false, true);
  for (const n of [1, 2, 3])
    push('nicho-' + n, 'Nicho ' + n, 0.83, 0.305, 0.35, 'móvel', false, true);
  for (const n of [1, 2])
    for (const [part, h, supports] of [
      ['base', n === 1 ? 0.26 : 0.3, true],
      ['colchao', 0.32, false],
    ] as const)
      items.push({
        id: 'cama-' + part + '-' + n,
        name: 'Cama ' + n + ' · ' + (part === 'base' ? 'base' : 'colchão'),
        l: n === 1 ? 1.92 : 1.85,
        w: n === 1 ? 1.38 : 1.41,
        h,
        category: 'cama',
        upright: false,
        supports,
      });
  for (const n of [1, 2])
    push('caixa-ventilador-' + n, 'Caixa de ventilador ' + n, 0.53, 0.2, 0.66, 'caixa', true, true);
  push('esteira', 'Esteira dobrada', 1.5, 0.53, 0.15, 'móvel', false, false);
  push('mala', 'Mala grande de roupas', 0.54, 0.33, 0.84, 'móvel', false, true);
  items.push({
    id: 'rolo-plastico-bolha-1',
    name: 'Rolo de plástico bolha 1',
    l: 1.3,
    w: 0.5,
    h: 0.5,
    category: 'móvel',
    upright: false,
    supports: false,
    shape: 'roll',
    loadLast: true,
  });
  items.push({
    id: 'carrinho',
    name: 'Carrinho de carga',
    l: 0.48,
    w: 0.14,
    h: 1.2,
    category: 'móvel',
    upright: true,
    supports: false,
    shape: 'handtruck',
    loadLast: true,
  });
  items.push({
    id: 'carrinho-base',
    name: 'Carrinho de carga · dentes',
    l: 0.56,
    w: 0.4,
    h: 0.03,
    category: 'móvel',
    upright: true,
    supports: true,
    supportOnly: 'caixa',
    shape: 'plate',
    loadLast: true,
  });
  push('baldes', '3 baldes de limpeza encaixados', 0.31, 0.31, 0.36, 'móvel', true, false);
  push('banquetas', '4 banquetas empilhadas', 0.34, 0.34, 0.62, 'móvel', true, false);
  push('mesa-porta', 'Mesa porta · tábua 200 × 80 cm', 2.0, 0.8, 0.035, 'tábua', false, false);
  for (const n of [1, 2])
    push('cavalete-' + n, 'Cavalete ' + n, 0.7, 0.65, 0.12, 'tábua', false, false);
  for (const n of [1, 2, 3])
    push(
      'prateleira-' + n,
      'Prateleira ' + n + ' · tábua 165 cm',
      1.65,
      0.305,
      0.02,
      'tábua',
      false,
      false,
    );
  for (let n = 1; n <= 18; n++) {
    const id = 'caixa-' + String(n).padStart(2, '0');
    const size = n === 18 ? ROBOT_BOX : PLANNED.includes(n) ? PURCHASED_BOX : EXISTING_BOX;
    const [l, w] = n === 18 ? [size.width, size.depth] : [size.depth, size.width];
    items.push({
      id,
      name: 'Caixa ' + n,
      l,
      w,
      h: size.height,
      category: 'caixa',
      upright: true,
      supports: true,
    });
  }
  // 20 caixas compradas, 7 já reservadas acima: 13 vagas distribuídas por conteúdo.
  let free = 20 - PLANNED.length,
    serial = 0;
  const wanted = options.boxAssignments ?? { cozinha: 6, eletro: 4, cacareco: 3 };
  const counts = BOX_KINDS.map((k) => {
    if (k.id === 'unassigned') return free;
    const v = wanted[k.id as keyof Assignments];
    const c =
      typeof v === 'number' && Number.isFinite(v) ? Math.min(free, Math.max(0, Math.floor(v))) : 0;
    free -= c;
    return c;
  });
  BOX_KINDS.forEach((k, i) => {
    for (let n = 0; n < (counts[i] ?? 0); n++) {
      const slot = String(++serial).padStart(2, '0');
      items.push({
        id: 'caixa-compra-' + slot,
        name: 'Caixa adicional ' + slot + ' · ' + k.label,
        l: PURCHASED_BOX.depth,
        w: PURCHASED_BOX.width,
        h: PURCHASED_BOX.height,
        category: 'caixa',
        upright: true,
        supports: true,
        color: k.color,
        group: k.id,
      });
    }
  });
  if (options.wardrobe)
    for (const [n, l, w, h] of [
      [1, 2.35, 0.47, 0.1],
      [2, 2.15, 0.47, 0.08],
      [3, 1.05, 0.59, 0.09],
    ] as const)
      push(
        'guarda-roupa-' + n,
        'Guarda-roupa desmontado · caixa ' + n,
        l,
        w,
        h,
        'guarda-roupa',
        false,
        true,
      );
  const excluded = new Set(options.excluded ?? []);
  return items
    .filter((it) => !excluded.has(it.id))
    .map((it): TruckItem => ({
      ...it,
      ...(WEIGHTS[it.id] !== undefined ? { weightKg: WEIGHTS[it.id] } : {}),
      ...(it.id === 'movel-cozinha' ? { supportOnly: 'caixa' as const, maxBoxStack: 3 } : {}),
      ...(it.id === 'geladeira' ? { backToCab: true } : {}),
      ...(it.id === 'cadeira-1' ? { supports: true, allowOnTop: ['rolo-plastico-bolha-1'] } : {}),
      ...(it.id === 'cadeira-2'
        ? { supports: true, allowOnTop: ['mesinha-1', 'mesinha-2', 'mesinha-3'], maxOnTop: 1 }
        : {}),
      ...(it.id === 'mesinha-1' ? { onTopOf: ['cadeira-2'], loadLast: true } : {}),
      ...(it.id.startsWith('cadeira-') ? { loadLast: true } : {}),
      ...(it.shape === 'roll' ? { onTopOf: ['cadeira-1'] } : {}),
      ...(it.id === 'lava-loucas'
        ? { supports: true, supportOnly: 'caixa' as const, maxOnTop: 2 }
        : {}),
      ...(/^nicho-\d$/.test(it.id) ? { lieFlat: true, upright: false } : {}),
      ...(it.id === 'rack' ? { upright: true } : {}),
      ...(it.id === 'banquetas' || it.category === 'guarda-roupa' ? { preferTop: true } : {}),
      ...(WRAPPED.test(it.id)
        ? { wrap: BUBBLE, l: it.l + 2 * BUBBLE, w: it.w + 2 * BUBBLE, h: it.h + 2 * BUBBLE }
        : {}),
      ...(heavy.has(it.id) ? { floorOnly: true } : {}),
    }));
}
