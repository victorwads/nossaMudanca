import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { buildArchitecture } from './architecture';
import type { Scene3DRoom } from './types';

const room: Scene3DRoom = {
  id: 'room',
  points: [
    [0, 0],
    [3, 0],
    [3, 2],
    [0, 2],
  ],
  architecture: { height: 2.5 },
};

describe('viewer architecture', () => {
  it('uses the outline by default and halves the height without changing the footprint', () => {
    const full = buildArchitecture([room], 'full', false);
    const half = buildArchitecture([room], 'half', false);
    expect(full.children).toHaveLength(4);
    const size = (shell: typeof full) => new Box3().setFromObject(shell).getSize(new Vector3());
    expect(size(full).y).toBeCloseTo(2.5);
    expect(size(half).y).toBeCloseTo(1.25);
    expect(size(half).x).toBeCloseTo(size(full).x);
  });
  it('respects explicit openings and deduplicates a reversed shared segment', () => {
    const a: Scene3DRoom = {
      ...room,
      architecture: {
        height: 2.5,
        walls: [
          { from: [0, 0], to: [1, 0] },
          { from: [2, 0], to: [3, 0] },
        ],
      },
    };
    const b: Scene3DRoom = {
      ...room,
      id: 'adjacent',
      architecture: { height: 2.5, walls: [{ from: [1, 0], to: [0, 0] }] },
    };
    const shell = buildArchitecture([a, b], 'full', false);
    expect(shell.children.map((wall) => wall.position.x)).toEqual([0.5, 2.5]);
    expect(
      buildArchitecture([{ ...room, architecture: { height: 2.5, walls: [] } }], 'full', false)
        .children,
    ).toHaveLength(0);
  });
  it('keeps an independent ceiling at full height and follows a concave outline', () => {
    const concave: Scene3DRoom = {
      ...room,
      points: [
        [0, 0],
        [3, 0],
        [3, 1],
        [1, 1],
        [1, 2],
        [0, 2],
      ],
      elevation: 0.2,
    };
    expect(buildArchitecture([concave], 'none', false).children).toHaveLength(0);
    const roof = buildArchitecture([concave], 'none', true);
    expect(roof.children).toHaveLength(1);
    const bounds = new Box3().setFromObject(roof);
    expect(bounds.min.y).toBeCloseTo(2.7);
    expect(bounds.max.y).toBeCloseTo(2.82);
  });
});
