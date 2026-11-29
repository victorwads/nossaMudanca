import { expect, it } from 'vitest';
import { createTemplateHigh } from '../templates.js';
import { boxToTruckItem, buildTruckItems, DEFAULT_BOX_CM } from './items.js';
import { packTruck } from './truckLoad.js';

it('caixa com medidas em cm vira metros; sem medidas usa defaultBoxCm', () => {
  expect(
    boxToTruckItem({ code: 'CX-001', dimensions: { widthCm: 28, heightCm: 38, depthCm: 50 } }),
  ).toMatchObject({
    id: 'box:CX-001',
    name: 'Caixa CX-001',
    l: 0.5,
    w: 0.28,
    h: 0.38,
    upright: true,
    category: 'caixa',
  });
  const est = boxToTruckItem(
    { code: 'CX-002', name: 'Livros', dimensions: null },
    { width: 30, height: 20, depth: 40 },
  );
  expect(est).toMatchObject({ name: 'Livros', l: 0.4, w: 0.3, h: 0.2 });
  expect(est.note).toContain('Medida padrão');
  expect(
    boxToTruckItem({ code: 'CX-3', dimensions: { widthCm: 0, heightCm: 1, depthCm: 1 } }).l,
  ).toBe(DEFAULT_BOX_CM.depth / 100);
});

it('junta caixas e só os móveis com goesInTruck; aplica ajustes e exclusões', () => {
  const plan = createTemplateHigh();
  const items = buildTruckItems({
    furniture: plan.furniture,
    boxes: [{ code: 'CX-001', category: 'Cozinha' }, { code: 'CX-002' }],
    overrides: { 'pdf-sala:rack': { upright: true } },
    excluded: ['furniture:pdf-sala:sofa', 'furniture:pdf-cozinha:fogao'],
  });
  const moving = plan.furniture.filter((f) => f.goesInTruck).length;
  expect(items).toHaveLength(moving - 2 + 2);
  expect(items.find((i) => i.id === 'box:CX-001')?.group).toBe('Cozinha');
  expect(items.find((i) => i.id === 'furniture:pdf-sala:rack')?.upright).toBe(true);
  const fridge = items.find((i) => i.id === 'furniture:pdf-cozinha:Geladeira 91 × 80 cm')!;
  expect(fridge).toMatchObject({
    category: 'eletro',
    upright: true,
    floorOnly: true,
    weightKg: 110,
    wrap: 0.02,
  });
  expect(fridge.h).toBeCloseTo(1.84);
  expect(
    items.some((i) => i.source?.type === 'furniture' && i.source.id === 'pdf-sala:tv-55'),
  ).toBe(false);
});

it('empacota uma carga mista (caixas + móveis) sem sobreposição', () => {
  const plan = createTemplateHigh();
  const items = buildTruckItems({
    furniture: plan.furniture.filter((f) => /rack|estante|cama|Geladeira|Máquina/.test(f.id)),
    boxes: Array.from({ length: 10 }, (_, i) => ({ code: 'CX-' + String(i + 1).padStart(3, '0') })),
  });
  const r = packTruck(items);
  expect(r.unplaced).toEqual([]);
  expect(r.placed).toHaveLength(items.length);
});
