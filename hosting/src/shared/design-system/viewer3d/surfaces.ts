import * as THREE from 'three';
import type { Viewer3DMaterial } from './types';

export function disposeTree(root: THREE.Object3D, sharedTextures?: ReadonlySet<THREE.Texture>) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((object) => {
    const drawable = object as Partial<{
      geometry: THREE.BufferGeometry;
      material: THREE.Material | THREE.Material[];
    }>;
    if (drawable.geometry) geometries.add(drawable.geometry);
    if (drawable.material) {
      for (const material of [drawable.material].flat()) {
        materials.add(material);
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture && !sharedTextures?.has(value)) textures.add(value);
        }
      }
    }
  });
  for (const item of [...geometries, ...materials, ...textures]) item.dispose();
  root.clear();
}

export const MATERIAL_MAPS = ['map', 'normalMap', 'roughnessMap'] as const;
export function physicalSurface(color: string, opacity: number, spec?: Viewer3DMaterial) {
  return new THREE.MeshPhysicalMaterial({
    color: spec?.color ?? color,
    opacity: opacity * (spec?.opacity ?? 1),
    transparent: opacity * (spec?.opacity ?? 1) < 1,
    roughness: spec?.roughness ?? 0.8,
    metalness: spec?.metalness ?? 0,
    ior: spec?.ior ?? 1.5,
    transmission: spec?.transmission ?? 0,
    sheen: spec?.sheen ?? 0,
    sheenColor: 0xffffff,
    clearcoat: spec?.clearcoat ?? 0,
    clearcoatRoughness: spec?.clearcoatRoughness ?? 0,
    thickness: spec?.thickness ?? 0,
    sheenRoughness: spec?.sheenRoughness ?? 0.8,
    specularIntensity: spec?.specularIntensity ?? 1,
    normalScale: new THREE.Vector2().setScalar(spec?.normalStrength ?? 1),
  });
}

/** Shared sky fill for raster PBR and the path tracer, independent of the backdrop. */
export function skyEnvironment() {
  const w = 128;
  const h = 64;
  const data = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    // DataTexture has no Y flip: low row indices are below the horizon.
    const sky = 0.22 + 0.92 * Math.min(1, Math.max(0, ((y + 0.5) / h - 0.35) / 0.3));
    for (let x = 0; x < w; x++) data.set([sky, sky, sky, 1], (y * w + x) * 4);
  }
  const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
