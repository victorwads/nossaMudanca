import type { FloorPoint, Scene3DContent, Size3, Vec3 } from './types';

export interface Bounds3 {
  min: Vec3;
  max: Vec3;
}

export const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** Cantos (x, z) do retângulo da base de um volume girado. */
export function footprint(position: Vec3, size: Size3, rotation = 0): FloorPoint[] {
  const angle = toRadians(rotation);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const hw = size.width / 2;
  const hd = size.depth / 2;
  const corners: FloorPoint[] = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ];
  return corners.map(([x, z]) => [
    position[0] + x * cos - z * sin,
    position[2] + x * sin + z * cos,
  ]);
}

/** Caixa envolvente de todo o conteúdo, ou null se vazio. */
export function contentBounds(content: Scene3DContent): Bounds3 | null {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  const add = (x: number, y: number, z: number) => {
    min[0] = Math.min(min[0] ?? x, x);
    min[1] = Math.min(min[1] ?? y, y);
    min[2] = Math.min(min[2] ?? z, z);
    max[0] = Math.max(max[0] ?? x, x);
    max[1] = Math.max(max[1] ?? y, y);
    max[2] = Math.max(max[2] ?? z, z);
  };
  for (const volume of [...content.boxes, ...(content.models ?? []), ...content.containers]) {
    const [, y] = volume.position;
    for (const [x, z] of footprint(volume.position, volume.size, volume.rotation)) {
      add(x, y, z);
      add(x, y + volume.size.height, z);
    }
  }
  for (const room of content.rooms) {
    const y = room.elevation ?? 0;
    for (const [x, z] of room.points) {
      add(x, y, z);
      add(x, y + (room.architecture?.height ?? room.wallHeight ?? 0), z);
    }
  }
  if (!Number.isFinite(min[0])) return null;
  return {
    min: [min[0] ?? 0, min[1] ?? 0, min[2] ?? 0],
    max: [max[0] ?? 0, max[1] ?? 0, max[2] ?? 0],
  };
}

/** Alvo e distância de câmera para enquadrar a caixa envolvente com o FOV vertical dado. */
export function framing(bounds: Bounds3, fovDegrees: number, aspect: number) {
  const center: Vec3 = [
    (bounds.min[0] + bounds.max[0]) / 2,
    (bounds.min[1] + bounds.max[1]) / 2,
    (bounds.min[2] + bounds.max[2]) / 2,
  ];
  const radius = Math.max(
    0.5,
    Math.hypot(
      bounds.max[0] - bounds.min[0],
      bounds.max[1] - bounds.min[1],
      bounds.max[2] - bounds.min[2],
    ) / 2,
  );
  const vertical = toRadians(fovDegrees) / 2;
  const horizontal = Math.atan(Math.tan(vertical) * Math.max(aspect, 0.1));
  const distance = (radius / Math.sin(Math.min(vertical, horizontal))) * 1.04;
  return { center, radius, distance };
}

export interface WallSegment {
  center: FloorPoint;
  length: number;
  /** Ângulo para rotation.y do three (eixo local x ao longo do segmento). */
  yaw: number;
}

/** Segmentos do contorno fechado de um polígono. */
export function wallSegments(points: readonly FloorPoint[]): WallSegment[] {
  if (points.length < 2) return [];
  const segments: WallSegment[] = [];
  points.forEach((from, index) => {
    const to = points[(index + 1) % points.length] ?? from;
    const dx = to[0] - from[0];
    const dz = to[1] - from[1];
    const length = Math.hypot(dx, dz);
    if (length < 1e-6) return;
    segments.push({
      center: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2],
      length,
      yaw: -Math.atan2(dz, dx),
    });
  });
  return segments;
}

/** Vertical FOV (degrees) giving ~100° horizontally, clamped so portrait screens don't fisheye. */
export function firstPersonFov(aspect: number, horizontal = 100) {
  const half = Math.tan((horizontal * Math.PI) / 360);
  const vertical = (2 * Math.atan(half / Math.max(aspect, 0.1)) * 180) / Math.PI;
  return Math.min(85, Math.max(60, vertical));
}
