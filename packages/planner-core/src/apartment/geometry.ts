import type { Point, Room } from '../schemas.js';

/** Contorno do cômodo; sem outline, o retângulo x,y,width,depth. */
export const outlineOf = (r: Pick<Room, 'x' | 'y' | 'width' | 'depth' | 'outline'>): Point[] =>
  r.outline ?? [
    { x: r.x, y: r.y },
    { x: r.x + r.width, y: r.y },
    { x: r.x + r.width, y: r.y + r.depth },
    { x: r.x, y: r.y + r.depth },
  ];

const at = (p: Point[], i: number): Point => {
  const v = p[((i % p.length) + p.length) % p.length];
  if (!v) throw new Error('polígono vazio');
  return v;
};

const signedArea = (p: Point[]) =>
  p.reduce((s, a, i) => {
    const b = at(p, i + 1);
    return s + a.x * b.y - b.x * a.y;
  }, 0) / 2;

export const areaOf = (p: Point[]) => Math.abs(signedArea(p));
export const roomArea = (r: Room) => areaOf(outlineOf(r));

/**
 * Recorta `subject` (qualquer polígono simples) pelo polígono convexo `clip`
 * (Sutherland–Hodgman). A área do resultado é a área da interseção.
 */
export function clipByConvex(subject: Point[], clip: Point[]): Point[] {
  const ccw = signedArea(clip) >= 0;
  let output = subject;
  for (let i = 0; i < clip.length && output.length; i++) {
    const a = at(clip, i),
      b = at(clip, i + 1);
    const side = (p: Point) => {
      const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
      return ccw ? cross : -cross;
    };
    const input = output;
    output = [];
    for (let j = 0; j < input.length; j++) {
      const p = at(input, j),
        q = at(input, j + 1),
        sp = side(p),
        sq = side(q);
      if (sp >= 0) output.push(p);
      if (sp >= 0 !== sq >= 0) {
        const t = sp / (sp - sq);
        output.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
      }
    }
  }
  return output;
}

/** Área da interseção entre um polígono convexo e outro polígono simples. */
export const intersectionArea = (convex: Point[], polygon: Point[]) =>
  convex.length < 3 || polygon.length < 3 ? 0 : areaOf(clipByConvex(polygon, convex));

/** Ponto dentro do polígono (regra par-ímpar). */
export function pointInPolygon(point: Point, polygon: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = at(polygon, i),
      b = at(polygon, j);
    if (
      a.y > point.y !== b.y > point.y &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x
    )
      inside = !inside;
  }
  return inside;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  depth: number;
}

export function boundsOf(points: Point[]): Bounds {
  if (!points.length) return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, depth: 0 };
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys);
  return { minX, minY, maxX, maxY, width: maxX - minX, depth: maxY - minY };
}

/** Limites da planta (todos os contornos de cômodos), em metros. */
export const planBounds = (rooms: Room[]): Bounds => boundsOf(rooms.flatMap(outlineOf));

/** Cômodo que contém o ponto (x, y da planta), ou undefined. */
export const roomAt = (rooms: Room[], point: Point): Room | undefined =>
  rooms.find((r) => pointInPolygon(point, outlineOf(r)));
