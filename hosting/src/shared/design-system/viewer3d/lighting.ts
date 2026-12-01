import * as THREE from 'three';
import { disposeTree } from './surfaces';
import type { FloorPoint, Scene3DRoom, Viewer3DLighting } from './types';

// Use the centroid of the largest inscribed triangle so concave rooms never
// place their light across a wall (e.g. L-shaped corridors).
function lightCenter(points: readonly FloorPoint[]) {
  const vertices = points.map(([x, z]) => new THREE.Vector2(x, z));
  let area = 0;
  let center: THREE.Vector2 | undefined;
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(vertices, [])) {
    if (a === undefined || b === undefined || c === undefined) continue;
    const [p, q, r] = [vertices[a], vertices[b], vertices[c]];
    if (!p || !q || !r) continue;
    const triangle = Math.abs((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
    if (triangle <= area) continue;
    area = triangle;
    center = new THREE.Vector2((p.x + q.x + r.x) / 3, (p.y + q.y + r.y) / 3);
  }
  return center;
}

export class RoomLights {
  readonly fittings = new THREE.Group();
  readonly lights = new THREE.Group();
  private mode: Viewer3DLighting = 'day';
  private roof = false;
  private on = true;

  /** Interior lights are a switch of their own, independent of Day/Night. */
  set(mode: Viewer3DLighting, roof: boolean, on = this.on) {
    this.mode = mode;
    this.roof = roof;
    this.on = on;
    const night = mode === 'night';
    this.fittings.visible = roof;
    this.fittings.traverse((object) => {
      if (object instanceof THREE.Mesh && object.material instanceof THREE.MeshStandardMaterial)
        object.material.emissiveIntensity = on ? (night ? 3 : 1.5) : 0;
    });
    // The path tracer tests the light itself, not the visibility of its group.
    for (const light of this.lights.children) light.visible = on;
  }

  get count() {
    return this.lights.children.length;
  }

  rebuild(rooms: readonly Scene3DRoom[]) {
    disposeTree(this.fittings);
    this.lights.clear();
    const color = 0xffd9ac;
    for (const room of rooms) {
      const { architecture: spec } = room;
      if (!spec || spec.ceilingHeight === null) continue;
      const height = spec.ceilingHeight ?? spec.height;
      if (height <= 0.3) continue;
      const center = lightCenter(room.points);
      if (!center) continue;
      const ceiling = (room.elevation ?? 0) + height;
      const light = new THREE.PointLight(color, 18, Math.max(5, height * 2.5), 2);
      light.position.set(center.x, ceiling - 0.17, center.y);
      this.lights.add(light);
      const fixture = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.13, 0.025, 16),
        new THREE.MeshStandardMaterial({ color: 0xfff5e5, emissive: color }),
      );
      fixture.position.set(center.x, ceiling - 0.014, center.y);
      this.fittings.add(fixture);
    }
    this.set(this.mode, this.roof, this.on);
  }

  dispose() {
    disposeTree(this.fittings);
    this.lights.clear();
  }
}
