import { afterEach, describe, it, expect, vi } from 'vitest';
import { BoxGeometry, Mesh, MeshStandardMaterial, PerspectiveCamera } from 'three';
import { clearStep, collisionWalls, walkOrigin } from './walkGeometry';
import { mirrorFace } from './planarMirror';
import { FirstPerson } from './firstPerson';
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
  it('starts in a concave room or chosen cargo bay, not in the missing corner', () => {
    const [x, y, z] = walkOrigin(content, 'L');
    expect(x > 0 && z > 0 && (x < 1 || z < 1)).toBe(true);
    expect(y).toBe(0.25);
    expect(walkOrigin(content, 'truck')).toEqual([10, 0, 4]);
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
  it('locks walking height, stops at walls even after a long frame and allows vertical flight', () => {
    vi.stubGlobal('window', new EventTarget());
    const canvas = Object.assign(new EventTarget(), {
      focus: () => {},
    }) as unknown as HTMLCanvasElement;
    const camera = new PerspectiveCamera();
    const controls = new FirstPerson(camera, canvas);
    controls.setContent(content);
    controls.configure('walk', 'truck', 1.75, content);
    controls.setStick(1, 0);
    controls.setLift(1);
    for (let i = 0; i < 120; i++) controls.update(1);
    expect(camera.position.y).toBe(1.75);
    expect(camera.position.x).toBeGreaterThan(10.5);
    expect(camera.position.x).toBeLessThanOrEqual(10.8);
    controls.configure('walk', 'truck', 1.82, content);
    expect(camera.position.y).toBe(1.82);
    controls.configure('fly', '', 1.82, content);
    controls.setLift(1);
    controls.update(0.05);
    expect(camera.position.y).toBeGreaterThan(1.82);
    controls.dispose();
  });
});
it('reflects a thin polished panel, not a chrome cube or matte wood', () => {
  const material = new MeshStandardMaterial({ metalness: 1, roughness: 0.015 });
  const panel = new Mesh(new BoxGeometry(1, 2, 0.01), material);
  expect(mirrorFace(panel)?.thin).toBe('z');
  expect(mirrorFace(new Mesh(new BoxGeometry(1, 1, 1), material))).toBeNull();
  material.roughness = 0.8;
  expect(mirrorFace(panel)).toBeNull();
});
