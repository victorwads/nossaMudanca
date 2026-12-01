import { afterEach, describe, it, expect, vi } from 'vitest';
import { BoxGeometry, Mesh, MeshStandardMaterial, PerspectiveCamera } from 'three';
import { clearStep, collisionWalls, walkOrigin } from './walkGeometry';
import { mirrorFace } from './planarMirror';
import { FirstPerson } from './firstPerson';
import { firstPersonFov } from './geometry';
import type { Scene3DContent } from './types';

const content: Scene3DContent = {
  boxes: [],
  containers: [{ id: 'truck', position: [10, 0, 4], size: { width: 2, depth: 4, height: 2 } }],
  rooms: [
    {
      id: 'L',
      points: [
        [0, 0],
        [5, 0],
        [5, 1],
        [1, 1],
        [1, 5],
        [0, 5],
      ],
      elevation: 0.25,
    },
  ],
};
afterEach(() => vi.unstubAllGlobals());
describe('first-person navigation', () => {
  it('starts in a concave room or cargo bay, not in the missing corner', () => {
    const [x, y, z] = walkOrigin(content);
    expect(x > 0 && z > 0 && (x < 1 || z < 1)).toBe(true);
    expect(y).toBe(0.25);
    expect(walkOrigin({ ...content, rooms: [] })).toEqual([10, 0, 4]);
  });
  it('prefers the largest room and avoids furniture covering its center', () => {
    const plan: Scene3DContent = {
      ...content,
      rooms: [
        ...content.rooms,
        {
          id: 'living',
          points: [
            [20, 0],
            [26, 0],
            [26, 5],
            [20, 5],
          ],
        },
      ],
      boxes: [{ id: 'sofa', position: [23, 0, 2.5], size: { width: 2, height: 1, depth: 2 } }],
    };
    const [x, , z] = walkOrigin(plan);
    expect(x > 20 && x < 26 && z > 0 && z < 5).toBe(true);
    expect(Math.abs(x - 23) > 1 || Math.abs(z - 2.5) > 1).toBe(true);
  });
  it('respects wall gaps and solid wall footprints', () => {
    const points = content.rooms[0]?.points ?? [];
    const walls = collisionWalls({
      ...content,
      rooms: [
        {
          id: 'open',
          points,
          architecture: {
            height: 2.5,
            walls: [{ from: [0, 0], to: [1, 0] }],
            wallFootprints: [
              [
                [4, 0],
                [5, 0],
                [5, 1],
                [4, 1],
              ],
            ],
          },
        },
      ],
    });
    expect(clearStep(0.5, 0.12, walls)).toBe(false);
    expect(clearStep(2, 0.1, walls)).toBe(true);
    expect(clearStep(4.1, 0.5, walls)).toBe(false);
  });
  it('lets the walker through floor-level doors but not windows or fixed elements', () => {
    const walls = collisionWalls({
      ...content,
      rooms: [
        {
          id: 'test',
          points: [],
          architecture: {
            height: 2.5,
            walls: [
              {
                from: [0, 0],
                to: [4, 0],
                openings: [
                  { type: 'door', offset: 0.5, width: 1, height: 2.1, sill: 0 },
                  { type: 'window', offset: 2.5, width: 1, height: 1, sill: 0.9 },
                ],
              },
            ],
            fixtures: [
              {
                kind: 'column',
                outline: [
                  [0, 2],
                  [1, 2],
                  [1, 3],
                  [0, 3],
                ],
                height: 2.5,
              },
            ],
          },
        },
      ],
    });
    expect(clearStep(1, 0, walls)).toBe(true);
    expect(clearStep(3, 0, walls)).toBe(false);
    expect(clearStep(0.5, 2, walls)).toBe(false);
  });
  it('locks walking height, walks through walls and allows vertical flight', () => {
    vi.stubGlobal('window', new EventTarget());
    const canvas = Object.assign(new EventTarget(), {
      focus: vi.fn(),
    }) as unknown as HTMLCanvasElement;
    const camera = new PerspectiveCamera();
    const controls = new FirstPerson(camera, canvas);
    const truck = { ...content, rooms: [] };
    controls.configure('walk', 1.75, truck);
    controls.setStick(1, 0);
    controls.setLift(1);
    for (let i = 0; i < 120; i++) controls.update(1);
    expect(camera.position.y).toBe(1.75);
    // The truck walls would stop at x≈10.8; walking now passes through them.
    expect(camera.position.x).toBeGreaterThan(12);
    controls.configure('walk', 1.82, truck);
    expect(camera.position.y).toBe(1.82);
    controls.configure('fly', 1.82, truck);
    controls.setLift(1);
    controls.update(0.05);
    expect(camera.position.y).toBeGreaterThan(1.82);
    controls.dispose();
  });
});
it('widens the first-person field of view without fisheye on portrait screens', () => {
  expect(firstPersonFov(16 / 9)).toBeGreaterThan(60);
  expect(firstPersonFov(16 / 9)).toBeLessThan(85);
  expect(firstPersonFov(9 / 19.5)).toBe(85);
  expect(firstPersonFov(4)).toBe(60);
});
it('reflects a thin polished panel, not a chrome cube or matte wood', () => {
  const material = new MeshStandardMaterial({ metalness: 1, roughness: 0.015 });
  const panel = new Mesh(new BoxGeometry(1, 2, 0.01), material);
  expect(mirrorFace(panel)?.thin).toBe('z');
  expect(mirrorFace(new Mesh(new BoxGeometry(1, 1, 1), material))).toBeNull();
  material.roughness = 0.8;
  expect(mirrorFace(panel)).toBeNull();
});
