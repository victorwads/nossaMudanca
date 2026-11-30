import * as THREE from 'three';
import type { FloorPoint, Scene3DRoom, Scene3DWall, Viewer3DWallMode } from './types';
import { EPS, planPath } from './architecturePolygons';

export const WALL_THICKNESS = 0.12;
const RAIL_HEIGHT = 0.5;

export function wallsOf(room: Scene3DRoom): readonly Scene3DWall[] {
  const { architecture: spec, points } = room;
  return (
    spec?.walls ??
    (spec?.wallFootprints?.length
      ? []
      : points.map((from, i) => ({
          from,
          to: points[(i + 1) % points.length] ?? from,
        })))
  );
}

export function wallFrame({ from, to, thickness = WALL_THICKNESS }: Scene3DWall) {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const length = Math.hypot(dx, dz);
  if (length < EPS) return null;
  const ux = dx / length;
  const uz = dz / length;
  const at = (t: number, side = 0): FloorPoint => [
    from[0] + ux * t - uz * side,
    from[1] + uz * t + ux * side,
  ];
  const strip = (start: number, end: number, depth = thickness) =>
    planPath([
      at(start, -depth / 2),
      at(end, -depth / 2),
      at(end, depth / 2),
      at(start, depth / 2),
    ]);
  return { at, length, thickness, strip, yaw: -Math.atan2(dz, dx) };
}

/** Section cuts full-height elements. Low walls and the guardrail are already partial. */
export function wallHeight(wall: Scene3DWall, height: number, mode: Viewer3DWallMode) {
  if (wall.kind === 'railing') return wall.height ?? 0;
  if (wall.kind === 'half') return wall.height ?? height / 2;
  return mode === 'half' ? Math.min(wall.height ?? height, height / 2) : (wall.height ?? height);
}

export function addRailing(
  shell: THREE.Group,
  wall: Scene3DWall,
  frame: NonNullable<ReturnType<typeof wallFrame>>,
  bottom: number,
  material: THREE.Material,
) {
  const { length, at, yaw } = frame;
  const height = wall.railing?.height ?? RAIL_HEIGHT;
  const handrail = Math.min(0.04, height / 4);
  const lower = height * 0.2;
  const piece = (x: number, width: number, y0: number, y1: number, depth: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, y1 - y0, depth), material);
    const [worldX, worldZ] = at(x);
    mesh.position.set(worldX, bottom + (y0 + y1) / 2, worldZ);
    mesh.rotation.y = yaw;
    shell.add(mesh);
  };
  piece(length / 2, length, height - handrail, height, 0.05);
  piece(length / 2, length, lower, lower + handrail / 2, 0.03);
  const inset = Math.min(0.04, length / 4);
  const span = length - 2 * inset;
  const bays = Math.min(128, Math.ceil(span / Math.max(0.25, wall.railing?.postSpacing ?? 1.2)));
  const pitch = span / bays;
  const divisions = Math.min(32, Math.ceil(pitch / 0.15));
  for (let i = 0; i <= bays; i++) {
    const x = inset + i * pitch;
    piece(x, Math.min(0.07, 2 * inset), 0, Math.min(0.012, lower), 0.06);
    piece(x, Math.min(0.035, 2 * inset), 0, height - handrail, 0.035);
    if (i === bays) break;
    for (let j = 1; j < divisions; j++)
      piece(x + (j / divisions) * pitch, 0.014, lower + handrail / 2, height - handrail, 0.018);
  }
}
