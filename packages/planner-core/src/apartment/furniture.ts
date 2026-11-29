import type { Furniture, Point, Room } from '../schemas.js';
import { boundsOf, intersectionArea, outlineOf, type Bounds } from './geometry.js';

type Box2D = Pick<Furniture, 'x' | 'z' | 'w' | 'd'>;

/** Retângulo do móvel sem rotação, na planta (y = z). */
export function footprint(b: Box2D): Point[] {
  return [
    { x: b.x - b.w / 2, y: b.z - b.d / 2 },
    { x: b.x + b.w / 2, y: b.z - b.d / 2 },
    { x: b.x + b.w / 2, y: b.z + b.d / 2 },
    { x: b.x - b.w / 2, y: b.z + b.d / 2 },
  ];
}

/** Retângulo do móvel girado (rotation em graus; mesma convenção do appinterface). */
export function rotatedFootprint(b: Box2D & Pick<Furniture, 'rotation'>): Point[] {
  const a = (b.rotation * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i = 0, j = 0]) => ({
    x: b.x + ((i * b.w) / 2) * c + ((j * b.d) / 2) * s,
    y: b.z - ((i * b.w) / 2) * s + ((j * b.d) / 2) * c,
  }));
}

export const furnitureBounds = (f: Furniture): Bounds => boundsOf(rotatedFootprint(f));

export type FurnitureWarningKind = 'outside-plan' | 'outside-room' | 'overlap';

export interface FurnitureWarning {
  furnitureId: string;
  kind: FurnitureWarningKind;
  message: string;
  /** Outro móvel envolvido (sobreposição). */
  otherId?: string;
}

export interface FurnitureWarningOptions {
  /** Área mínima (m²) para contar como fora/sobreposto. Padrão 1e-5, como no appinterface. */
  tolerance?: number;
  /** Ignora sobreposições entre estes pares de tipos (ex.: tapete sob o sofá). */
  ignoreOverlapKinds?: Furniture['kind'][];
}

const verticalOverlap = (a: Furniture, b: Furniture) => {
  const a0 = a.elevation ?? 0,
    b0 = b.elevation ?? 0;
  return Math.min(a0 + a.h, b0 + b.h) - Math.max(a0, b0);
};

/**
 * Avisos de posição: móvel fora da planta, atravessando o limite do próprio cômodo, ou
 * sobreposto a outro móvel (considerando a altura). Cômodos não se sobrepõem entre si.
 */
export function furnitureWarnings(
  rooms: Room[],
  furniture: Furniture[],
  options: FurnitureWarningOptions = {},
): FurnitureWarning[] {
  const eps = options.tolerance ?? 1e-5;
  const ignore = new Set(options.ignoreOverlapKinds ?? []);
  const outlines = new Map(rooms.map((r) => [r.id, outlineOf(r)]));
  const warnings: FurnitureWarning[] = [];
  const polys = furniture.map(rotatedFootprint);
  furniture.forEach((f, i) => {
    const poly = polys[i] ?? [];
    const area = f.w * f.d;
    const inPlan = [...outlines.values()].reduce((s, o) => s + intersectionArea(poly, o), 0);
    if (Math.abs(inPlan - area) > eps)
      warnings.push({
        furnitureId: f.id,
        kind: 'outside-plan',
        message: 'Fora da planta ou atravessando uma parede externa. Confira antes de confirmar.',
      });
    else if (f.roomId !== undefined) {
      const own = outlines.get(f.roomId);
      if (own && Math.abs(intersectionArea(poly, own) - area) > eps)
        warnings.push({
          furnitureId: f.id,
          kind: 'outside-room',
          message: 'Atravessa o limite do cômodo de origem. Confira antes de confirmar.',
        });
    }
  });
  for (let i = 0; i < furniture.length; i++)
    for (let j = i + 1; j < furniture.length; j++) {
      const a = furniture[i],
        b = furniture[j];
      if (!a || !b || ignore.has(a.kind) || ignore.has(b.kind)) continue;
      if (verticalOverlap(a, b) < eps) continue;
      if (intersectionArea(polys[i] ?? [], polys[j] ?? []) <= eps) continue;
      warnings.push(
        {
          furnitureId: a.id,
          otherId: b.id,
          kind: 'overlap',
          message: 'Sobreposição com outro móvel: ' + b.name,
        },
        {
          furnitureId: b.id,
          otherId: a.id,
          kind: 'overlap',
          message: 'Sobreposição com outro móvel: ' + a.name,
        },
      );
    }
  return warnings;
}
