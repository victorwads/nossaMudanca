import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

/** Only very smooth, thin metallic panels qualify; never turn a rounded chrome object into a mirror. */
export function mirrorFace(mesh: THREE.Mesh) {
  const surface = mesh.material;
  if (
    !(surface instanceof THREE.MeshStandardMaterial) ||
    surface.roughness > 0.06 ||
    surface.metalness < 0.9
  )
    return null;
  mesh.geometry.computeBoundingBox();
  const bounds = mesh.geometry.boundingBox;
  if (!bounds) return null;
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const axes = (['x', 'y', 'z'] as const).slice().sort((a, b) => size[a] - size[b]);
  const [thin, second] = axes;
  if (!thin || !second || size[second] <= 0 || size[thin] > size[second] * 0.18) return null;
  return { size, center, thin, color: surface.color };
}

/** One bounded raster reflection pass for the nearest mirror. No probes in path-traced geometry. */
export class PlanarMirror {
  private panels: { mesh: THREE.Mesh; face: NonNullable<ReturnType<typeof mirrorFace>> }[] = [];
  private readonly world = new THREE.Vector3();
  private probe: Reflector | null = null;
  private normal = new THREE.Vector3();
  private toward = new THREE.Vector3();
  scan(content: THREE.Object3D) {
    this.clear();
    content.traverseVisible((object) => {
      if (object instanceof THREE.Mesh) {
        const mesh = object as THREE.Mesh;
        const face = mirrorFace(mesh);
        if (face) this.panels.push({ mesh, face });
      }
    });
  }
  clear() {
    if (this.probe) {
      this.probe.removeFromParent();
      this.probe.geometry.dispose();
      this.probe.dispose();
      this.probe = null;
    }
    this.panels = [];
  }
  update(camera: THREE.Camera) {
    let nearest = this.panels[0],
      distance = Infinity;
    for (const panel of this.panels) {
      const d = panel.mesh
        .localToWorld(this.world.copy(panel.face.center))
        .distanceToSquared(camera.position);
      if (d < distance) {
        distance = d;
        nearest = panel;
      }
    }
    if (!nearest) return;
    const {
      mesh,
      face: { thin, size, center, color },
    } = nearest;
    const probe = (this.probe ??= new Reflector(new THREE.PlaneGeometry(1, 1), {
      textureWidth: 512,
      textureHeight: 512,
      multisample: 0,
      clipBias: 0.002,
      color,
    }));
    if (probe.parent !== mesh) mesh.add(probe);
    const toward = mesh.worldToLocal(this.toward.copy(camera.position)).sub(center);
    const sign = toward[thin] >= 0 ? 1 : -1;
    this.normal.set(0, 0, 0);
    this.normal[thin] = sign;
    probe.position.copy(center).addScaledVector(this.normal, size[thin] / 2 + 0.001);
    probe.rotation.set(
      thin === 'y' ? (-sign * Math.PI) / 2 : 0,
      thin === 'x' ? (sign * Math.PI) / 2 : thin === 'z' && sign < 0 ? Math.PI : 0,
      0,
    );
    probe.scale.set(thin === 'x' ? size.z : size.x, thin === 'y' ? size.z : size.y, 1);
  }
}
