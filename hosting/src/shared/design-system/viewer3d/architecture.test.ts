import { Box3, Raycaster, Vector3, type Group } from 'three';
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
const size = (shell: Group) => new Box3().setFromObject(shell).getSize(new Vector3());
const hits = (shell: Group, start: Vector3, direction: Vector3, far = 10) => {
  shell.updateMatrixWorld(true);
  return new Raycaster(start, direction, 0, far).intersectObject(shell, true);
};
const wallHit = (shell: Group, x: number, y: number) =>
  hits(shell, new Vector3(x, y, -1), new Vector3(0, 0, 1), 1.5);
const roofHit = (shell: Group, x: number, z: number) =>
  hits(shell, new Vector3(x, 6, z), new Vector3(0, -1, 0))[0]?.point.y;

describe('viewer architecture', () => {
  it('uses the legacy outline by default and exposes a solid section across its thickness', () => {
    const full = buildArchitecture([room], 'full', false);
    const half = buildArchitecture([room], 'half', false);
    expect(size(full).y).toBeCloseTo(2.5);
    expect(size(half).y).toBeCloseTo(1.25);
    expect(size(half).x).toBeCloseTo(size(full).x);
    expect(roofHit(half, 1.5, 0.04)).toBeCloseTo(1.25);
    expect(roofHit(half, 1.5, 0.08)).toBeUndefined();
  });
  it('subtracts door and window from overlapping masonry, leaving sill and lintel', () => {
    const walls: Scene3DRoom = {
      ...room,
      architecture: {
        height: 2.5,
        walls: [
          {
            from: [0, 0],
            to: [3, 0],
            thickness: 0.24,
            openings: [
              { type: 'door', offset: 0.2, width: 0.8, height: 2.1, sill: 0 },
              { type: 'window', offset: 1.3, width: 1.2, height: 1.0, sill: 0.9 },
            ],
          },
          { from: [3, 0], to: [0, 0] },
        ],
      },
    };
    const full = buildArchitecture([walls], 'full', false);
    const half = buildArchitecture([walls], 'half', false);
    expect(wallHit(full, 0.5, 1.8)).toHaveLength(0);
    expect(wallHit(full, 0.5, 2.3)[0]?.point.z).toBeCloseTo(-0.12);
    expect(wallHit(full, 1.8, 1.1)).toHaveLength(0);
    expect(wallHit(full, 1.8, 0.7)).not.toHaveLength(0);
    expect(wallHit(full, 1.8, 2.2)).not.toHaveLength(0);
    expect(roofHit(half, 1.8, 0.06)).toBeCloseTo(0.9);
    expect(roofHit(half, 1.8, 0)).toBeCloseTo(0.935);
    expect(roofHit(half, 2.8, 0.04)).toBeCloseTo(1.25);
  });
  it('covers the concave outline and narrow partitions but neither its notch nor uncovered rooms', () => {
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
      architecture: { height: 2.5, walls: [] },
    };
    const neighbor: Scene3DRoom = {
      ...concave,
      points: [
        [3.14, 0],
        [5, 0],
        [5, 1],
        [3.14, 1],
      ],
    };
    const open: Scene3DRoom = {
      ...neighbor,
      points: [
        [5, 0],
        [6, 0],
        [6, 1],
        [5, 1],
      ],
      architecture: { height: 2.5, ceilingHeight: null, walls: [] },
    };
    const roof = buildArchitecture([concave, neighbor, open], 'full', true);
    expect(roofHit(roof, 2, 0.4)).toBeCloseTo(2.82);
    expect(roofHit(roof, 0.5, 1.8)).toBeCloseTo(2.82);
    expect(roofHit(roof, 3.07, 0.4)).toBeCloseTo(2.82);
    expect(roofHit(roof, 2, 1.8)).toBeUndefined();
    expect(roofHit(roof, 5.5, 0.4)).toBeUndefined();
  });
  it('keeps physical parapets, rails and free fixtures separate from the cutaway; hides them together', () => {
    const balcony: Scene3DRoom = {
      ...room,
      architecture: {
        height: 2.5,
        walls: [
          { from: [0, 0], to: [3, 0], kind: 'railing', height: 0.7, railing: { height: 0.5 } },
          { from: [0, 0], to: [0, 2], kind: 'half', height: 0.6 },
        ],
        fixtures: [
          {
            kind: 'bbq',
            outline: [
              [1, 1],
              [2, 1],
              [2, 2],
              [1, 2],
            ],
            height: 0.6,
            elevation: 0.9,
          },
        ],
      },
    };
    const half = buildArchitecture([balcony], 'half', false);
    expect(roofHit(half, 1.5, 0)).toBeCloseTo(1.2);
    expect(roofHit(half, 1.5, 0.04)).toBeCloseTo(0.7);
    expect(roofHit(half, 0, 1.5)).toBeCloseTo(0.6);
    expect(roofHit(half, 1.5, 1.5)).toBeCloseTo(1.5);
    expect(buildArchitecture([balcony], 'none', true).children).toHaveLength(0);
  });
});
