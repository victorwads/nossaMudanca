import * as THREE from 'three';
import { PathTracingSceneGenerator } from 'three-gpu-pathtracer';
import { describe, expect, it, vi } from 'vitest';
import { buildArchitecture } from './architecture';
import { SceneEnvironment } from './environment';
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

describe('ray tracing scene', () => {
  it('keeps the masonry section, ground and textured skyline bound to their own materials', async () => {
    const texture = new THREE.Texture();
    const loader = vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockResolvedValue(texture);
    try {
      const scene = new THREE.Scene();
      const syncBackground = vi.fn();
      const syncMaterials = vi.fn();
      const backdrop = new SceneEnvironment(scene, '#eeeeee', syncBackground, syncMaterials);
      backdrop.set('urban');
      backdrop.rebuildCity([0, 0, 0], 3, 0);
      await backdrop.texture('facade');

      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.MeshStandardMaterial(),
      );
      ground.uuid = 'zz-ground';
      const masonry = buildArchitecture([room], 'half', false);
      scene.add(masonry, ground, backdrop.buildings);
      scene.updateMatrixWorld(true);
      const meshes: {
        uuid: string;
        parent: THREE.Object3D | null;
        geometry: THREE.BufferGeometry;
        material: unknown;
      }[] = [];
      scene.traverseVisible((object) => {
        if (object instanceof THREE.Mesh) {
          const geometry: unknown = object.geometry;
          if (!(geometry instanceof THREE.BufferGeometry)) return;
          meshes.push({
            uuid: object.uuid,
            parent: object.parent,
            geometry: geometry as THREE.BufferGeometry,
            material: object.material,
          });
        }
      });
      meshes.sort((a, b) => (a.uuid < b.uuid ? -1 : 1));

      // eslint-disable-next-line @typescript-eslint/no-deprecated -- Exercise the tracer’s geometry packer without WebGL.
      const generator = new PathTracingSceneGenerator(scene);
      generator.generateBVH = false;
      const { geometry, materials } = generator.generate();
      const indices = geometry.getAttribute('materialIndex');
      const colors = geometry.getAttribute('color');
      let vertex = 0;
      for (const mesh of meshes) {
        const material = materials[indices.getX(vertex)];
        expect(material).toBe(mesh.material);
        if (mesh.parent === backdrop.buildings) {
          expect(material).toHaveProperty('map', texture);
          const tint = mesh.geometry.getAttribute('color');
          expect(tint.itemSize).toBe(4);
          expect(colors.getX(vertex)).toBeCloseTo(tint.getX(0));
          expect(colors.getW(vertex)).toBe(1);
        }
        vertex += mesh.geometry.getAttribute('position').count;
      }
      expect(syncMaterials).toHaveBeenCalled();
      backdrop.dispose();
    } finally {
      loader.mockRestore();
    }
  });
});
