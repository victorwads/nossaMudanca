import * as THREE from 'three';
import { wallSegments } from './geometry';
import type { FloorPoint, Scene3DRoom, Viewer3DWallMode } from './types';

const WALL_THICKNESS = 0.12;
const CEILING_THICKNESS = 0.12;

const floorShape = (points: readonly FloorPoint[]) =>
  new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));

function slab(
  points: readonly FloorPoint[],
  bottom: number,
  height: number,
  surface: THREE.Material,
) {
  const mesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(floorShape(points), { depth: height, bevelEnabled: false }),
    surface,
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = bottom;
  return mesh;
}

function outlineWalls(points: readonly FloorPoint[]) {
  return points.map((from, index) => ({ from, to: points[(index + 1) % points.length] ?? from }));
}

/** Thick walls follow explicit segments when supplied (including deliberate gaps and open rooms). */
export function buildArchitecture(
  rooms: readonly Scene3DRoom[],
  mode: Viewer3DWallMode,
  ceiling: boolean,
) {
  const shell = new THREE.Group();
  const surfaces = new Map<string, THREE.MeshStandardMaterial>();
  const material = (color: string) => {
    const surface =
      surfaces.get(color) ?? new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    surfaces.set(color, surface);
    return surface;
  };
  const shared = new Set<string>();
  for (const room of rooms) {
    const spec = room.architecture;
    if (!spec || room.points.length < 3) continue;
    const y = room.elevation ?? 0;
    if (ceiling && spec.ceilingHeight !== null)
      shell.add(
        slab(
          room.points,
          y + (spec.ceilingHeight ?? spec.height),
          CEILING_THICKNESS,
          material('#e9e8e3'),
        ),
      );
    if (mode === 'none') continue;
    const height = mode === 'half' ? spec.height / 2 : spec.height;
    const surface = material(room.wallColor ?? '#f0eee9');
    const footprints = spec.wallFootprints ?? [];
    for (const polygon of footprints) {
      if (polygon.length >= 3) shell.add(slab(polygon, y, height, surface));
    }
    for (const { from, to } of spec.walls ?? (footprints.length ? [] : outlineWalls(room.points))) {
      const segment = wallSegments([from, to])[0];
      if (!segment) continue;
      // For adjacent rooms on the same centerline, keep just one copy of a shared wall.
      const endpoints = [from, to]
        .map((point) => point.map((n) => Math.round(n * 1e4)).join(','))
        .sort();
      const key = [...endpoints, y, height].join(':');
      if (shared.has(key)) continue;
      shared.add(key);
      const length = segment.length + (spec.walls ? 0 : WALL_THICKNESS);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(length, height, WALL_THICKNESS), surface);
      wall.position.set(segment.center[0], y + height / 2, segment.center[1]);
      wall.rotation.y = segment.yaw;
      shell.add(wall);
    }
  }
  return shell;
}
