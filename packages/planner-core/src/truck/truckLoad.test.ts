import { beforeAll, expect, it } from 'vitest';
import { highTruckItems } from './fixtures/highTruckItems.js';
import {
  BUBBLE,
  DEFAULT_TRUCK,
  MAX_BOX_STACK,
  packTruck,
  weightOf,
  type Placement,
} from './truckLoad.js';

const overlaps = (a: Placement, b: Placement) => {
  const o = (p: number, q: number, s: number, t: number) => Math.min(q, t) - Math.max(p, s);
  return (
    o(a.x, a.x + a.dx, b.x, b.x + b.dx) > 1e-6 &&
    o(a.y, a.y + a.dy, b.y, b.y + b.dy) > 1e-6 &&
    o(a.z, a.z + a.dz, b.z, b.z + b.dz) > 1e-6
  );
};
const restsOn = (a: Placement, b: Placement) =>
  Math.abs(a.z - (b.z + b.dz)) < 1e-6 &&
  Math.min(a.x + a.dx, b.x + b.dx) > Math.max(a.x, b.x) &&
  Math.min(a.y + a.dy, b.y + b.dy) > Math.max(a.y, b.y);

// A carga completa pode esgotar todas as estratégias: calculada uma vez e reaproveitada.
const items = highTruckItems({ wardrobe: false, excluded: ['fogao', 'sofa'] });
let fullLoad: ReturnType<typeof packTruck>;
beforeAll(() => {
  fullLoad = packTruck(items, DEFAULT_TRUCK, 0.02);
}, 120_000);

it('simula a carga com a estante no baú 4,40 × 2,20 × 2,50 sem sobreposição e respeitando apoio', () => {
  const r = fullLoad;
  expect(r.placed.filter((p) => p.item.id === 'estante')).toHaveLength(1);
  expect([...r.placed.map((p) => p.item.id), ...r.unplaced.map((i) => i.id)].sort()).toEqual(
    items.map((i) => i.id).sort(),
  );
  for (const a of r.placed) {
    expect(a.x + a.dx).toBeLessThanOrEqual(DEFAULT_TRUCK.length + 1e-6);
    expect(a.y + a.dy).toBeLessThanOrEqual(DEFAULT_TRUCK.width + 1e-6);
    expect(a.z + a.dz).toBeLessThanOrEqual(DEFAULT_TRUCK.height + 1e-6);
    if (a.item.upright) expect(a.dz).toBeCloseTo(a.item.h);
    if (a.item.floorOnly) expect(a.z).toBe(0);
    if (a.item.category === 'caixa') expect(a.dz).toBeCloseTo(a.item.h);
    for (const b of r.placed) if (a !== b) expect(overlaps(a, b)).toBe(false);
  }
  const cab = r.placed.find((p) => p.item.id === 'movel-cozinha')!;
  const onCab = r.placed.filter((p) => restsOn(p, cab));
  expect(onCab.length).toBeGreaterThan(0);
  for (const p of onCab) expect(p.item.category).toBe('caixa');
});

it('itens que riscam e cadeiras vão com 2 cm de plástico bolha em cada lado', () => {
  const fridge = items.find((i) => i.id === 'geladeira')!;
  expect(BUBBLE).toBe(0.02);
  expect(fridge.l).toBeCloseTo(0.95);
  expect(fridge.w).toBeCloseTo(0.91);
  expect(fridge.h).toBeCloseTo(1.84);
  expect(items.find((i) => i.id === 'cadeira-1')!.wrap).toBeCloseTo(0.02);
  expect(items.find((i) => i.id === 'nicho-1')!.wrap).toBeUndefined();
});

it('carrega cada grupo de caixas junto, na ordem em que aparecem', () => {
  const slots = highTruckItems({
    wardrobe: false,
    boxAssignments: { cozinha: 4, eletro: 2, cacareco: 1 },
  }).filter(({ group }) => group);
  expect(slots).toHaveLength(13);
  const r = packTruck(slots);
  expect(r.unplaced).toEqual([]);
  const order = r.placed.map(({ item }) => item.group);
  const runs = order.filter((c, i) => i === 0 || c !== order[i - 1]);
  expect(runs).toEqual(['cozinha', 'eletro', 'cacareco', 'unassigned']);
});

it('carrinho por último junto às portas; rolo por último; mesinha sobre a de metal; nichos deitados; rack em pé; até 2 caixas no lava-louças', () => {
  const r = fullLoad;
  const rear = Math.max(...r.placed.map((p) => p.x + p.dx));
  const at = (id: string) => r.placed.find((q) => q.item.id === id)!;
  for (const id of ['carrinho', 'carrinho-base'])
    expect(rear - (at(id).x + at(id).dx)).toBeLessThan(0.05);
  expect(r.placed[r.placed.length - 1]!.item.shape).toBe('roll');
  expect(at('rolo-plastico-bolha-1').x + at('rolo-plastico-bolha-1').dx).toBeCloseTo(rear);
  expect(restsOn(at('mesinha-1'), at('cadeira-2'))).toBe(true);
  for (const p of r.placed)
    if (p.item.id !== 'rolo-plastico-bolha-1') expect(restsOn(p, at('cadeira-1'))).toBe(false);
  for (const p of r.placed.filter((q) => q.item.lieFlat))
    expect(p.dz).toBeCloseTo(Math.min(p.item.l, p.item.w, p.item.h));
  expect(at('rack').dz).toBeCloseTo(at('rack').item.h);
  const onDw = r.placed.filter((p) => restsOn(p, at('lava-loucas')));
  expect(onDw.length).toBeLessThanOrEqual(2);
  for (const p of onDw) expect(p.item.category).toBe('caixa');
});

it.each([0.015, 0.02])(
  'cabe a carga sem a estante com parede de 2 cm e folga de %s m; cadeiras no fim, junto às portas',
  (gap) => {
    const r = packTruck(
      highTruckItems({ wardrobe: true, excluded: ['fogao', 'sofa', 'estante'] }),
      { length: 4.4 - 0.04, width: 2.2 - 0.04, height: 2.5 - 0.02 },
      gap,
    );
    const chairs = r.placed.filter((p) => p.item.id.startsWith('cadeira-'));
    expect(chairs).toHaveLength(2);
    for (const chair of chairs) {
      expect(chair.z).toBe(0);
      expect(4.36 - chair.x - chair.dx).toBeLessThan(0.75);
      expect(r.placed.length - chair.order).toBeLessThanOrEqual(6);
    }
    expect(r.unplaced.map((u) => u.name)).toEqual([]);
    const plate = r.placed.find((p) => p.item.shape === 'plate')!;
    expect(plate.z).toBe(0);
    expect(plate.x + plate.dx).toBeCloseTo(4.36);
    for (const p of r.placed) if (restsOn(p, plate)) expect(p.item.category).toBe('caixa');
    expect(r.placed[r.placed.length - 1]!.item.shape).toBe('roll');
  },
  120_000,
);

it('carrega primeiro os pesados, empilha no máximo 4 caixas e só 3 sobre o móvel de cozinha', () => {
  const r = packTruck(
    highTruckItems({ wardrobe: true, excluded: ['fogao', 'sofa', 'estante'] }),
    { length: 4.36, width: 2.16, height: 2.48 },
    0.015,
  );
  expect(r.placed.slice(0, 4).map((p) => p.item.id)).toEqual([
    'geladeira',
    'lavadora',
    'lava-loucas',
    'movel-cozinha',
  ]);
  const boxes = r.placed.filter((p) => p.item.category === 'caixa');
  const cab = r.placed.find((p) => p.item.id === 'movel-cozinha')!;
  for (const b of boxes) {
    let depth = 1,
      cur = b;
    for (;;) {
      const below = boxes.find((q) => restsOn(cur, q));
      if (!below) break;
      depth++;
      cur = below;
    }
    expect(depth).toBeLessThanOrEqual(MAX_BOX_STACK);
    if (restsOn(cur, cab)) expect(depth).toBeLessThanOrEqual(3);
  }
}, 120_000);

it('weightOf usa o peso informado ou estima pela categoria e volume', () => {
  const base = { id: 'x', name: 'x', l: 1, w: 1, h: 1, upright: false, supports: true };
  expect(weightOf({ ...base, category: 'móvel', weightKg: 7 })).toBe(7);
  expect(weightOf({ ...base, category: 'caixa' })).toBe(12);
  expect(weightOf({ ...base, category: 'cama', name: 'Colchão' })).toBe(20);
  expect(weightOf({ ...base, category: 'móvel' })).toBe(60);
});

it('caminhão vazio e item que não cabe', () => {
  expect(packTruck([]).placed).toEqual([]);
  const r = packTruck([
    {
      id: 'big',
      name: 'Grande',
      l: 9,
      w: 1,
      h: 1,
      category: 'móvel',
      upright: true,
      supports: true,
    },
  ]);
  expect(r.unplaced.map((i) => i.id)).toEqual(['big']);
});
