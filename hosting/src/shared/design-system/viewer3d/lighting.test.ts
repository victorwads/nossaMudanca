import { Mesh, MeshStandardMaterial, PointLight } from 'three';
import { describe, expect, it } from 'vitest';
import { RoomLights } from './lighting';
import type { Scene3DRoom } from './types';

const room: Scene3DRoom = {
  id: 'concave',
  points: [
    [0, 0],
    [4, 0],
    [4, 1],
    [1, 1],
    [1, 4],
    [0, 4],
  ],
  elevation: 0.3,
  architecture: { height: 2.8, ceilingHeight: 2.5 },
};

describe('room lighting', () => {
  it('uses ceiling height, stays inside concave rooms and skips open-air areas', () => {
    const setup = new RoomLights();
    setup.rebuild([room, { ...room, architecture: { height: 2.5, ceilingHeight: null } }]);
    expect(setup.lights.children).toHaveLength(1);
    const [light] = setup.lights.children;
    expect(light).toBeInstanceOf(PointLight);
    if (!light) throw new Error('Expected one room light');
    expect(light.position.y).toBeCloseTo(2.63);
    expect(light.position.x < 1 || light.position.z < 1).toBe(true);
    setup.dispose();
  });

  it('switches lights independently of Day/Night and only shows the fittings with a roof', () => {
    const setup = new RoomLights();
    setup.rebuild([room]);
    const [light] = setup.lights.children;
    const [fixture] = setup.fittings.children;
    if (!(fixture instanceof Mesh) || !(fixture.material instanceof MeshStandardMaterial)) {
      throw new Error('Expected a ceiling fitting');
    }
    expect(light?.visible).toBe(true);
    setup.set('night', false);
    expect(light?.visible).toBe(true);
    expect(setup.fittings.visible).toBe(false);
    setup.set('night', true);
    expect(setup.fittings.visible).toBe(true);
    const night = fixture.material.emissiveIntensity;
    expect(night).toBeGreaterThan(0);
    setup.set('day', true);
    expect(light?.visible).toBe(true);
    expect(fixture.material.emissiveIntensity).toBeGreaterThan(0);
    expect(fixture.material.emissiveIntensity).toBeLessThan(night);
    setup.set('night', true, false);
    expect(light?.visible).toBe(false);
    expect(fixture.material.emissiveIntensity).toBe(0);
    setup.set('day', true);
    expect(light?.visible).toBe(false);
    setup.dispose();
  });
});
