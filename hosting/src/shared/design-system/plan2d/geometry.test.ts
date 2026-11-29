import { describe, expect, it } from 'vitest';
import {
  fitViewBox,
  itemCorners,
  nextRotation,
  polygonArea,
  polygonCentroid,
  snapTo,
} from './geometry';

const square = [
  [0, 0],
  [4, 0],
  [4, 3],
  [0, 3],
] as const;

describe('plan2d geometry', () => {
  it('calcula área e centroide do cômodo', () => {
    expect(polygonArea(square)).toBe(12);
    expect(polygonCentroid(square)).toEqual([2, 1.5]);
  });

  it('gira os cantos do item em torno do centro', () => {
    const corners = itemCorners({ x: 1, z: 1, width: 2, depth: 1, rotation: 90 });
    expect(corners[0]?.[0]).toBeCloseTo(1.5);
    expect(corners[0]?.[1]).toBeCloseTo(0);
  });

  it('enquadra cômodos com margem e usa itens sem cômodos', () => {
    expect(fitViewBox([{ id: 'r', points: square }], [], 0.5)).toEqual({
      x: -0.5,
      y: -0.5,
      width: 5,
      height: 4,
    });
    const box = fitViewBox([], [{ id: 'i', x: 0, z: 0, width: 2, depth: 2 }], 0);
    expect(box).toEqual({ x: -1, y: -1, width: 2, height: 2 });
    // Item fora dos cômodos continua dentro do enquadramento.
    const outside = fitViewBox(
      [{ id: 'r', points: square }],
      [{ id: 'i', x: -2, z: 1, width: 2, depth: 2 }],
      0,
    );
    expect(outside.x).toBe(-3);
  });

  it('encaixa e gira em passos', () => {
    expect(snapTo(1.234, 0.05)).toBe(1.25);
    expect(snapTo(1.234, 0)).toBe(1.234);
    expect(nextRotation(0)).toBe(90);
    expect(nextRotation(270)).toBe(0);
    expect(nextRotation(-90)).toBe(0);
  });
});
