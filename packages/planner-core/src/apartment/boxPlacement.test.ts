import { describe, expect, it } from 'vitest';
import type { Furniture, Room } from '../schemas.js';
import { defaultBoxRoom, homeBoxSize, placeHomeBoxes, type HomeBox } from './boxPlacement.js';
import { rotatedFootprint } from './furniture.js';
import { intersectionArea, outlineOf } from './geometry.js';

const when = '2026-11-30T10:00:00.000Z';
const living: Room = { id: 'living', name: 'Sala', kind: 'living', x: 0, y: 0, width: 3, depth: 3 };
const bedroom: Room = {
  id: 'bed',
  name: 'Quarto',
  kind: 'bedroom',
  x: 3,
  y: 0,
  width: 4,
  depth: 3,
};
const boxes = Array.from({ length: 10 }, (_, i) => ({ code: `CX-${i}` }));

describe('placeHomeBoxes', () => {
  it('organiza colunas estáveis de no máximo três e não depende da ordem de leitura', () => {
    const plan = { rooms: [living], furniture: [] };
    const { placements, unplaced } = placeHomeBoxes(plan, boxes, when);
    expect(unplaced).toEqual([]);
    const columns = new Map<string, number[]>();
    for (const p of placements.values()) {
      if (!p) throw new Error('Missing placement');
      const key = `${p.x}:${p.z}`;
      columns.set(key, [...(columns.get(key) ?? []), p.y]);
    }
    expect([...columns.values()].map((ys) => ys.length)).toEqual([3, 3, 3, 1]);
    expect([...columns.values()][0]).toEqual([0, 0.3, 0.6]);
    expect(placeHomeBoxes(plan, [...boxes].reverse(), when).placements).toEqual(placements);
  });

  it('respeita o cômodo, teto, paredes explícitas e legadas, fixtures, móveis girados e caixas manuais', () => {
    const outline = [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
      { x: 3, y: 1 },
      { x: 2, y: 1 },
      { x: 2, y: 3 },
      { x: 0, y: 3 },
    ];
    const fixture = [
      { x: 0.1, y: 0.1 },
      { x: 0.8, y: 0.1 },
      { x: 0.8, y: 0.8 },
      { x: 0.1, y: 0.8 },
    ];
    const wall = { x: 1, z: 0.5, w: 0.35, d: 1, rotation: 0 };
    const legacy = rotatedFootprint({ x: 1.5, z: 1.9, w: 0.2, d: 0.8, rotation: 0 });
    const room: Room = {
      ...living,
      outline,
      ceilingHeight: 0.7,
      fixtures: [{ id: 'fx', kind: 'column', outline: fixture, height: 1 }],
      walls: [{ a: { x: 1, y: 0 }, b: { x: 1, y: 1 }, thickness: 0.35 }],
      wallFootprints: [legacy],
    };
    const item: Furniture = {
      id: 'sofa',
      name: 'Sofá',
      kind: 'furniture',
      transport: 'none',
      x: 0.5,
      z: 1.1,
      w: 0.8,
      d: 0.4,
      h: 1.2,
      rotation: 33,
    };
    const placement = {
      x: 1.5,
      z: 0.8,
      y: 0,
      roomId: room.id,
      auto: false,
      placedAt: when,
      rotation: 40,
    };
    const manual: HomeBox = { code: 'CX-manual', placement };
    const result = placeHomeBoxes(
      { rooms: [room], furniture: [item] },
      [...boxes, manual],
      when,
      true,
    );
    expect(result.placements.size).toBe(boxes.length);
    expect(result.placements.has(manual.code)).toBe(false);
    const occupied = [
      fixture,
      legacy,
      rotatedFootprint(wall),
      rotatedFootprint(item),
      rotatedFootprint({ ...placement, ...homeBoxSize(manual) }),
    ];
    const size = homeBoxSize(manual);
    for (const p of result.placements.values()) {
      if (!p) throw new Error('Missing placement');
      const polygon = rotatedFootprint({ ...p, ...size });
      expect(intersectionArea(polygon, outline)).toBeCloseTo(size.w * size.d);
      for (const obstacle of occupied) expect(intersectionArea(polygon, obstacle)).toBeCloseTo(0);
      expect(p.y + size.h).toBeLessThanOrEqual(0.7);
    }
  });

  it('escolhe destino, padrão, living ou maior cômodo e não força encaixe impossível', () => {
    expect(defaultBoxRoom([bedroom, living])?.id).toBe(living.id);
    expect(defaultBoxRoom([bedroom, living], bedroom.id)?.id).toBe(bedroom.id);
    expect(defaultBoxRoom([{ ...living, enabled: false }, bedroom])?.id).toBe(bedroom.id);
    expect(defaultBoxRoom([{ ...living, kind: 'hall' }, bedroom])?.id).toBe(bedroom.id);
    const plan = { rooms: [living, bedroom], furniture: [], defaultBoxRoomId: bedroom.id };
    const inputs = [
      { code: 'default' },
      { code: 'living', destinationRoomId: living.id },
      { code: 'huge', dimensions: { widthCm: 500, depthCm: 500, heightCm: 300 } },
    ];
    const result = placeHomeBoxes(plan, inputs, when);
    expect(result.unplaced).toEqual(['huge']);
    expect(result.placements.get('living')?.roomId).toBe(living.id);
    expect(result.placements.get('default')?.roomId).toBe(bedroom.id);
  });

  it('não atualiza posições salvas e completa a pilha sem ultrapassar três', () => {
    const plan = { rooms: [living], furniture: [] };
    const pose = {
      x: 0.8,
      z: 0.8,
      y: 0,
      rotation: 0,
      roomId: living.id,
      auto: true,
      placedAt: when,
    };
    const first = [
      { code: 'a', placement: pose },
      { code: 'b', placement: { ...pose, y: 0.3 } },
    ];
    const result = placeHomeBoxes(plan, [...first, { code: 'c' }, { code: 'd' }], when);
    expect([...result.placements.keys()]).toEqual(['c', 'd']);
    expect(result.placements.get('c')).toMatchObject({ x: pose.x, z: pose.z, y: 0.6 });
    expect(result.placements.get('d')?.y).toBe(0);
  });
});
