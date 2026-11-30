import { ShapeUtils, Vector2 } from 'three';
import { contentBounds, footprint } from './geometry';
import type { FloorPoint, Scene3DContent, Vec3 } from './types';

interface Segment {
  from: FloorPoint;
  to: FloorPoint;
}
const edges = (points: readonly FloorPoint[]): Segment[] =>
  points.map((from, i) => ({ from, to: points[(i + 1) % points.length] ?? from }));

export function collisionWalls(content: Scene3DContent) {
  return [
    ...content.rooms.flatMap((room) => {
      const footprints = room.architecture?.wallFootprints ?? [];
      return [
        ...footprints.flatMap(edges),
        ...(room.architecture?.walls ?? (footprints.length ? [] : edges(room.points))),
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

/** The incenter of the triangle with most clearance stays inside even an L-shaped room. */
export function walkOrigin(content: Scene3DContent, area: string): Vec3 {
  const room =
    content.rooms.find((r) => r.id === area) ??
    (content.containers.some((c) => c.id === area) ? undefined : content.rooms[0]);
  if (room && room.points.length >= 3) {
    const points = room.points.map(([x, z]) => new Vector2(x, z));
    let best = -1,
      origin: Vec3 = [points[0]?.x ?? 0, room.elevation ?? 0, points[0]?.y ?? 0];
    for (const triangle of ShapeUtils.triangulateShape(points, [])) {
      const [a, b, c] = triangle.map((i) => points[i]);
      if (!a || !b || !c) continue;
      const u = b.distanceTo(c),
        v = c.distanceTo(a),
        w = a.distanceTo(b),
        p = u + v + w;
      const radius = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / p;
      if (radius > best) {
        best = radius;
        origin = [
          (u * a.x + v * b.x + w * c.x) / p,
          room.elevation ?? 0,
          (u * a.y + v * b.y + w * c.y) / p,
        ];
      }
    }
    return origin;
  }
  const container = content.containers.find((c) => c.id === area) ?? content.containers[0];
  if (container) return container.position;
  const bounds = contentBounds(content);
  return bounds
    ? [(bounds.min[0] + bounds.max[0]) / 2, bounds.min[1], (bounds.min[2] + bounds.max[2]) / 2]
    : [0, 0, 0];
}
