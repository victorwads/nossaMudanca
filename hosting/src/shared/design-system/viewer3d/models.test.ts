import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { fitModel, proceduralModel } from './models';

describe('viewer model fitting', () => {
  it('fits an off-origin model to the planned dimensions and anchors the base', () => {
    const model = new THREE.Mesh(new THREE.BoxGeometry(4, 2, 1));
    model.position.set(1, 5, -8);
    const fit = fitModel(model, { width: 2, height: 0.8, depth: 1.72 });
    expect(fit).not.toBeNull();
    const bounds = new THREE.Box3().setFromObject(fit!);
    expect(bounds.min.y).toBeCloseTo(0);
    expect(bounds.max.y).toBeCloseTo(0.8);
    expect(bounds.min.x).toBeCloseTo(-1);
    expect(bounds.max.z).toBeCloseTo(0.86);
  });

  it('uses independent material slots on procedural parts and rejects empty models', async () => {
    const top = new THREE.MeshPhysicalMaterial({ color: '#bc9971' });
    const model = await proceduralModel(
      [{ slot: 'top', center: [0, 0.5, 0], size: { width: 1, height: 1, depth: 1 }, radius: 0.06 }],
      () => top,
    );
    expect(model.children[0]).toHaveProperty('material', top);
    expect(fitModel(new THREE.Group(), { width: 1, height: 1, depth: 1 })).toBeNull();
  });
});
