import { describe, expect, it } from 'vitest';
import type { Furniture, Room } from '../schemas.js';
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
