import { contentBounds, footprint } from './geometry';
import type { FloorPoint, Scene3DContent, Scene3DWall, Vec3 } from './types';

interface Segment {
  from: FloorPoint;
  to: FloorPoint;
}
const edges = (points: readonly FloorPoint[]): Segment[] =>
  points.map((from, i) => ({ from, to: points[(i + 1) % points.length] ?? from }));

function walkableSegments(wall: Scene3DWall): Segment[] {
  const gaps = (wall.openings ?? [])
    .filter((o) => o.type === 'door' && o.sill < 0.05 && o.height >= 1.75)
    .sort((a, b) => a.offset - b.offset);
  if (!gaps.length) return [wall];
  const dx = wall.to[0] - wall.from[0],
    dz = wall.to[1] - wall.from[1];
  const len = Math.hypot(dx, dz);
  if (!len) return [];
  const at = (t: number): FloorPoint => [
    wall.from[0] + (dx * t) / len,
    wall.from[1] + (dz * t) / len,
  ];
  const result: Segment[] = [];
  let cursor = 0;
  for (const { offset, width } of gaps) {
    if (offset > cursor) result.push({ from: at(cursor), to: at(offset) });
    cursor = Math.max(cursor, offset + width);
  }
  if (cursor < len) result.push({ from: at(cursor), to: wall.to });
  return result;
}

export function collisionWalls(content: Scene3DContent) {
  return [
    ...content.rooms.flatMap((room) => {
      const footprints = room.architecture?.wallFootprints ?? [];
      return [
        ...footprints.flatMap(edges),
        ...(room.architecture?.fixtures ?? [])
          .filter((f) => (f.elevation ?? 0) < 1.75)
          .flatMap((f) => edges(f.outline)),
        ...(room.architecture?.walls ?? (footprints.length ? [] : edges(room.points))).flatMap(
          walkableSegments,
        ),
      ];
    }),
    ...content.containers.flatMap((c) => edges(footprint(c.position, c.size, c.rotation))),
  ];
}

export function clearStep(x: number, z: number, walls: readonly Segment[]) {
  return walls.every(({ from: [a, b], to: [c, d] }) => {
    const dx = c - a,
      dz = d - b;
    const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1)));
    return (x - a - t * dx) ** 2 + (z - b - t * dz) ** 2 >= 0.2 ** 2;
  });
}

function inside([x, z]: FloorPoint, polygon: readonly FloorPoint[]) {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i],
      b = polygon[j];
    if (a && b && a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0])
      hit = !hit;
  }
  return hit;
}
function area(polygon: readonly FloorPoint[]) {
  return (
    Math.abs(edges(polygon).reduce((sum, { from: [x, z], to: [a, b] }) => sum + x * b - a * z, 0)) /
    2
  );
}

/** Prefer the largest usable room. Search from its center out, excluding wall masses and furniture. */
export function walkOrigin(content: Scene3DContent): Vec3 {
  const walls = collisionWalls(content);
  const solid = [
    ...content.rooms.flatMap((room) => [
      ...(room.architecture?.wallFootprints ?? []),
      ...(room.architecture?.fixtures ?? [])
        .filter((f) => (f.elevation ?? 0) < 1.75)
        .map((f) => f.outline),
    ]),
    ...[...content.boxes, ...(content.models ?? [])].map((item) =>
      footprint(item.position, item.size, item.rotation),
    ),
  ];
  const regions = [
    ...content.rooms.map((r) => ({ points: r.points, y: r.elevation ?? 0 })),
    ...content.containers.map((c) => ({
      points: footprint(c.position, c.size, c.rotation),
      y: c.position[1],
    })),
  ]
    .map((r) => ({ ...r, area: area(r.points) }))
    .filter((r) => r.area > 0)
    .sort((a, b) => b.area - a.area);
  let fallback: Vec3 | undefined;
  for (const { points, y } of regions) {
    const xs = points.map((p) => p[0]),
      zs = points.map((p) => p[1]);
    const minX = Math.min(...xs),
      maxX = Math.max(...xs),
      minZ = Math.min(...zs),
      maxZ = Math.max(...zs);
    const cx = (minX + maxX) / 2,
      cz = (minZ + maxZ) / 2;
    // Bound samples in very large imported rooms and refine the grid for narrow ones.
    const nx = Math.min(65, Math.max(3, Math.ceil((maxX - minX) / 0.25) | 1)),
      nz = Math.min(65, Math.max(3, Math.ceil((maxZ - minZ) / 0.25) | 1));
    const candidates: FloorPoint[] = [];
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++)
        candidates.push([
          minX + ((i + 0.5) * (maxX - minX)) / nx,
          minZ + ((j + 0.5) * (maxZ - minZ)) / nz,
        ]);
    const distance = ([x, z]: FloorPoint) => (x - cx) ** 2 + (z - cz) ** 2;
    for (const p of candidates.sort((a, b) => distance(a) - distance(b))) {
      const [x, z] = p;
      if (!inside(p, points)) continue;
      fallback ??= [x, y, z];
      if (clearStep(x, z, walls) && !solid.some((poly) => inside(p, poly))) return [x, y, z];
    }
  }
  if (fallback) return fallback;
  const bounds = contentBounds(content);
  return bounds
    ? [(bounds.min[0] + bounds.max[0]) / 2, bounds.min[1], (bounds.min[2] + bounds.max[2]) / 2]
    : [0, 0, 0];
}
