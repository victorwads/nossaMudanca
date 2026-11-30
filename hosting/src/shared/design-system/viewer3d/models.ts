import * as THREE from 'three';
import type { Size3, Viewer3DModel } from './types';

/** Enquadra também arquivos com origem/unidade arbitrárias: dimensões e base vêm do plano. */
export function fitModel(input: THREE.Object3D, size: Size3): THREE.Group | null {
  const bounds = new THREE.Box3().setFromObject(input, true);
  const extent = bounds.getSize(new THREE.Vector3());
  if (![extent.x, extent.y, extent.z].every((n) => Number.isFinite(n) && n > 0)) return null;
  const center = bounds.getCenter(new THREE.Vector3());
  const offset = new THREE.Group();
  offset.position.set(-center.x, -bounds.min.y, -center.z);
  offset.add(input);
  const fitted = new THREE.Group();
  fitted.add(offset);
  fitted.scale.set(size.width / extent.x, size.height / extent.y, size.depth / extent.z);
  return fitted;
}

export async function proceduralModel(
  parts: Extract<Viewer3DModel['source'], { type: 'procedural' }>['parts'],
  materialFor: (slot: string) => THREE.Material,
) {
  const { RoundedBoxGeometry } = await import('three/addons/geometries/RoundedBoxGeometry.js');
  const group = new THREE.Group();
  for (const {
    center,
    size: { width, height, depth },
    radius,
    shape,
    slot,
  } of parts) {
    const geometry =
      shape === 'sphere'
        ? new THREE.SphereGeometry(0.5, 32, 20).scale(width, height, depth)
        : shape === 'cone'
          ? new THREE.ConeGeometry(0.5, 1, 32).scale(width, height, depth)
          : shape === 'torus'
            ? new THREE.TorusGeometry(0.35, 0.15, 20, 40).scale(width, height, depth / 0.3)
            : radius
              ? new RoundedBoxGeometry(width, height, depth, 2, radius)
              : new THREE.BoxGeometry(width, height, depth);
    const mesh = new THREE.Mesh(geometry, materialFor(slot));
    mesh.position.set(...center);
    group.add(mesh);
  }
  return group;
}
