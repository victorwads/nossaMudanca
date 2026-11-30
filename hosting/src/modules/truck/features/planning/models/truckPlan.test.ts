import { describe, expect, it } from 'vitest';
import { DEFAULT_TRUCK, packTruck, type Furniture } from '@nossa-mudanca/planner-core';
import {
  DEFAULT_TRUCK_CONFIG,
  loadSignature,
  loadStats,
  parseMeasures,
  placementToScene,
  presetOf,
  summarizeSources,
  toSavedLoad,
  TRUCK_PRESETS,
  truckItemsFor,
  type TruckSources,
} from './truckPlan';

const sofa: Furniture = {
  id: 'sofa',
  name: 'Sofá',
  kind: 'furniture',
  w: 2,
  d: 0.9,
  h: 0.8,
  x: 0,
  z: 0,
  rotation: 0,
  transport: 'truck',
};
const sources: TruckSources = {
  carBoxes: [],
  boxes: [
    { code: 'CX-001', dimensions: { widthCm: 40, heightCm: 30, depthCm: 50 } },
    { code: 'CX-002', dimensions: null },
  ],
  furniture: [
    sofa,
    { ...sofa, id: 'mesa', name: 'Mesa', transport: 'none' },
    { ...sofa, id: 'cx', name: 'Caixa da planta', kind: 'box' },
  ],
};

describe('truckPlan', () => {
  it('monta caixas (padrão para as sem medidas) e só móveis com transporte truck, sem caixas da planta', () => {
    const config = { ...DEFAULT_TRUCK_CONFIG, defaultBoxCm: { width: 30, height: 20, depth: 40 } };
    const items = truckItemsFor(sources, config);
    expect(items.map((i) => i.id)).toEqual(['furniture:sofa', 'box:CX-001', 'box:CX-002']);
    expect(items.find((i) => i.id === 'box:CX-002')).toMatchObject({ l: 0.4, w: 0.3, h: 0.2 });
    expect(summarizeSources(sources, items)).toEqual({
      boxes: 2,
      measuredBoxes: 1,
      furniture: 1,
      hasApartmentPlan: true,
    });
    expect(
      summarizeSources({ boxes: [], carBoxes: [], furniture: null }, []).hasApartmentPlan,
    ).toBe(false);
  });

  it('reconhece presets e caminhão manual', () => {
    expect(presetOf(DEFAULT_TRUCK)).toBe('medium');
    expect(presetOf(TRUCK_PRESETS.large)).toBe('large');
    expect(presetOf({ length: 5, width: 2, height: 2 })).toBe('custom');
  });

  it('valida medidas digitadas', () => {
    expect(parseMeasures({ a: '4,4', b: '2.2', c: '2.5' })).toEqual([4.4, 2.2, 2.5]);
    expect(parseMeasures({ a: '', b: '2', c: '2' })).toBeNull();
    expect(parseMeasures({ a: '-1', b: '2', c: '2' })).toBeNull();
  });

  it('calcula ocupação, peso e assinatura; converte para a cena 3D', () => {
    const items = truckItemsFor(sources, DEFAULT_TRUCK_CONFIG);
    const load = toSavedLoad(packTruck(items), items, DEFAULT_TRUCK, '2026-01-01T00:00:00Z');
    const stats = loadStats(load);
    expect(stats.placedCount).toBe(3);
    expect(stats.unplacedCount).toBe(0);
    expect(stats.occupancy).toBeCloseTo(stats.placedVolume / (4.4 * 2.2 * 2.5));
    expect(stats.weightKg).toBeGreaterThan(24);
    expect(load.signature).toBe(loadSignature([...items].reverse(), DEFAULT_TRUCK));
    expect(load.signature).not.toBe(loadSignature(items, TRUCK_PRESETS.small));
    const p = load.placements[0]!;
    expect(placementToScene(p)).toMatchObject({
      position: [p.x + p.dx / 2, p.z, p.y + p.dy / 2],
      size: { width: p.dx, height: p.dz, depth: p.dy },
    });
  });
});
