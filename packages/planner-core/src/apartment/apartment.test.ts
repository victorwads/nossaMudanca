import { describe, expect, it } from 'vitest';
import type { Furniture, Room } from '../schemas.js';
import { createTemplateHigh } from '../templates.js';
import { furnitureWarnings, rotatedFootprint } from './furniture.js';
import {
  areaOf,
  clipByConvex,
  intersectionArea,
  outlineOf,
  planBounds,
  roomAt,
  roomArea,
} from './geometry.js';

const room = (id: string, x: number, y: number, width: number, depth: number): Room => ({
  id,
  name: id,
  kind: 'living',
  x,
  y,
  width,
  depth,
});
const piece = (over: Partial<Furniture>): Furniture => ({
  id: 'm',
  name: 'Móvel',
  kind: 'furniture',
  w: 1,
  d: 0.5,
  h: 1,
  x: 1,
  z: 1,
  rotation: 0,
  transport: 'truck',
  ...over,
});

describe('geometria', () => {
  it('área e interseção com cômodo em L (não convexo)', () => {
    const l: Room = {
      ...room('l', 0, 0, 2, 2),
      outline: [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        { x: 2, y: 1 },
        { x: 1, y: 1 },
        { x: 1, y: 2 },
        { x: 0, y: 2 },
      ],
    };
    expect(roomArea(l)).toBeCloseTo(3);
    const square = outlineOf(room('q', 0.5, 0.5, 1, 1));
    expect(intersectionArea(square, outlineOf(l))).toBeCloseTo(0.75);
    expect(areaOf(clipByConvex(outlineOf(l), square))).toBeCloseTo(0.75);
    expect(roomAt([l], { x: 1.5, y: 1.5 })).toBeUndefined();
    expect(roomAt([l], { x: 0.5, y: 1.5 })?.id).toBe('l');
  });
  it('limites da planta cobrem todos os cômodos', () => {
    expect(planBounds([room('a', 0, 0, 2, 3), room('b', 2, -1, 1, 1)])).toEqual({
      minX: 0,
      minY: -1,
      maxX: 3,
      maxY: 3,
      width: 3,
      depth: 4,
    });
  });
});

describe('móveis', () => {
  it('rotaciona a pegada em graus em torno do centro (90° troca largura e profundidade)', () => {
    const p = rotatedFootprint(piece({ rotation: 90 }));
    const xs = p.map((q) => q.x),
      ys = p.map((q) => q.y);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(0.5);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(1);
    expect(areaOf(p)).toBeCloseTo(0.5);
  });
  it('avisa saída da planta, do cômodo e sobreposição só quando as alturas se cruzam', () => {
    const rooms = [room('a', 0, 0, 2, 2), room('b', 2, 0, 2, 2)];
    const ws = furnitureWarnings(rooms, [
      piece({ id: 'fora', x: 50, z: 50, rotation: 45 }),
      piece({ id: 'divisa', roomId: 'a', x: 2, z: 1 }),
      piece({ id: 'm1', roomId: 'a', x: 0.6, z: 0.4 }),
      piece({ id: 'm2', roomId: 'a', x: 0.8, z: 0.5 }),
      piece({ id: 'alto', roomId: 'b', x: 3, z: 1, elevation: 2 }),
      piece({ id: 'baixo', roomId: 'b', x: 3, z: 1, h: 0.5 }),
    ]);
    const kinds = (id: string) => ws.filter((w) => w.furnitureId === id).map((w) => w.kind);
    expect(kinds('fora')).toEqual(['outside-plan']);
    expect(kinds('divisa')).toContain('outside-room');
    expect(kinds('m1')).toContain('overlap');
    expect(ws.find((w) => w.furnitureId === 'm2')?.otherId).toBe('m1');
    expect(kinds('alto')).toEqual([]);
    expect(kinds('baixo')).toEqual([]);
  });
});

describe('template-high (móveis do appinterface)', () => {
  const plan = createTemplateHigh();
  const byId = (id: string) => plan.furniture.find((f) => f.id === id)!;
  it('guarda-roupa 210 × 240 cm, 60 cm de profundidade, no quarto da pose salva', () => {
    const g = byId('pdf-quarto-02:guarda-roupa');
    expect([g.w, g.d, g.h]).toEqual([0.6, 2.1, 2.4]);
    expect(Math.round(g.rotation)).toBe(180);
    expect(g.transport).toBe('truck');
  });
  it('duas camas de 141 × 185 com 55 cm até o colchão (+ travesseiros)', () => {
    for (const id of ['pdf-quarto-02:cama', 'pdf-quarto-03:cama']) {
      const c = byId(id);
      expect([c.w, c.d]).toEqual([1.41, 1.85]);
      expect(c.h).toBeCloseTo(0.62);
      expect(c.kind).toBe('bed');
    }
  });
  it('lavadora, lava-louças, móvel de cozinha e geladeira mantêm os envelopes', () => {
    const w = byId('pdf-sacada:Máquina de lavar · posição proposta');
    expect([w.w, w.d, w.h]).toEqual([0.6, 0.66, 0.85]);
    expect(byId('pdf-cozinha:lava-loucas-cooktop').w).toBeCloseTo(0.634, 2);
    const m = byId('pdf-cozinha:Móvel cozinha 201,5 cm');
    expect([m.w, m.d]).toEqual([0.54, 2.015]);
    expect(byId('pdf-cozinha:Geladeira 91 × 80 cm').weightKg).toBe(110);
  });
  it('mesa porta 200 × 80 ocupa sala e cozinha', () => {
    const mesa = byId('pdf-sala:mesa-porta-cavaletes');
    expect([mesa.w, mesa.d]).toEqual([2, 0.8]);
    const regions = plan.rooms.filter((r) => ['pdf-sala', 'pdf-cozinha'].includes(r.id));
    const poly = rotatedFootprint(mesa);
    expect(regions.reduce((s, r) => s + intersectionArea(poly, outlineOf(r)), 0)).toBeCloseTo(1.6);
    for (const r of regions) expect(intersectionArea(poly, outlineOf(r))).toBeGreaterThan(0);
  });
  it('ar-condicionado fica na parede (2,15 m) e 4 caixas sobre o guarda-roupa, sem colidir', () => {
    expect(byId('pdf-sala:ar-sala').elevation).toBeCloseTo(2.15);
    const onTop = plan.furniture.filter((f) => /caixa-1[5-8]$/.test(f.id));
    expect(onTop).toHaveLength(4);
    for (const f of onTop) expect(f.elevation).toBeCloseTo(2.4);
    expect(plan.furniture.filter((f) => /:caixa-\d{2}$/.test(f.id))).toHaveLength(18);
  });
  it('as três malas cabem no quartinho com as posições salvas', () => {
    const ws = furnitureWarnings(plan.rooms, plan.furniture);
    const bags = plan.furniture.filter((f) => f.id.startsWith('pdf-quarto-01:mala-'));
    expect(bags).toHaveLength(3);
    for (const bag of bags) expect(ws.filter((w) => w.furnitureId === bag.id)).toEqual([]);
  });
  it('só sofá e fogão (à venda) ficam fora da planta; o resto está dentro de algum cômodo', () => {
    const outside = furnitureWarnings(plan.rooms, plan.furniture)
      .filter((w) => w.kind === 'outside-plan')
      .map((w) => w.furnitureId);
    expect(outside.sort()).toEqual(['pdf-cozinha:fogao', 'pdf-sala:sofa']);
  });
  it('caixas da planta não vão pelo plano (vêm da lista de caixas); fixos e carro ficam', () => {
    for (const f of plan.furniture.filter((f) => f.kind === 'box'))
      expect(f.transport).toBe('none');
    for (const id of [
      'pdf-sala:tv-55',
      'pdf-sala:robo-aspirador',
      'pdf-bwc-01:vaso',
      'pdf-sala:ar-sala',
    ])
      expect(byId(id).transport).toBe('none');
    for (const id of ['pdf-sala:rack', 'pdf-sala:estante', 'pdf-quarto-01:mala-grande'])
      expect(byId(id).transport).toBe('truck');
  });
});
