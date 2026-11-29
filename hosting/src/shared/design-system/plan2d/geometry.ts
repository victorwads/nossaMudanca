import type { Plan2DItem, Plan2DRoom, PlanPoint } from './types';

export interface ViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Área (m²) pelo método do laço (shoelace). */
export function polygonArea(points: readonly PlanPoint[]): number {
  let sum = 0;
  points.forEach(([x1, z1], index) => {
    const [x2, z2] = points[(index + 1) % points.length] ?? [x1, z1];
    sum += x1 * z2 - x2 * z1;
  });
  return Math.abs(sum) / 2;
}

/** Centroide do polígono (média dos vértices se degenerado). */
export function polygonCentroid(points: readonly PlanPoint[]): PlanPoint {
  let area = 0;
  let cx = 0;
  let cz = 0;
  points.forEach(([x1, z1], index) => {
    const [x2, z2] = points[(index + 1) % points.length] ?? [x1, z1];
    const cross = x1 * z2 - x2 * z1;
    area += cross;
    cx += (x1 + x2) * cross;
    cz += (z1 + z2) * cross;
  });
  if (Math.abs(area) < 1e-9) {
    const n = Math.max(points.length, 1);
    return [points.reduce((s, [x]) => s + x, 0) / n, points.reduce((s, [, z]) => s + z, 0) / n];
  }
  return [cx / (3 * area), cz / (3 * area)];
}

/** Cantos do retângulo girado (sentido horário em tela, z para baixo). */
export function itemCorners(
  item: Pick<Plan2DItem, 'x' | 'z' | 'width' | 'depth' | 'rotation'>,
): PlanPoint[] {
  const angle = ((item.rotation ?? 0) * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const hw = item.width / 2;
  const hd = item.depth / 2;
  const local: PlanPoint[] = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ];
  return local.map(([x, z]) => [item.x + x * cos - z * sin, item.z + x * sin + z * cos]);
}

/** viewBox que enquadra cômodos (ou, sem cômodos, os itens) com margem. */
export function fitViewBox(
  rooms: readonly Plan2DRoom[],
  items: readonly Plan2DItem[],
  margin = 0.5,
): ViewBox {
  // Itens fora dos cômodos (ex.: móvel ainda sem lugar) também precisam ficar visíveis e arrastáveis.
  const points: PlanPoint[] = [
    ...rooms.flatMap((room) => [...room.points]),
    ...items.flatMap((item) => itemCorners(item)),
  ];
  if (points.length === 0) return { x: -5, y: -5, width: 10, height: 10 };
  const xs = points.map(([x]) => x);
  const zs = points.map(([, z]) => z);
  const minX = Math.min(...xs) - margin;
  const minZ = Math.min(...zs) - margin;
  return {
    x: minX,
    y: minZ,
    width: Math.max(Math.max(...xs) + margin - minX, 1),
    height: Math.max(Math.max(...zs) + margin - minZ, 1),
  };
}

/** Arredonda para o passo (0 = sem encaixe), sem ruído de ponto flutuante. */
export function snapTo(value: number, step: number): number {
  if (step <= 0) return value;
  return Number((Math.round(value / step) * step).toFixed(6));
}

/** Próxima rotação em passos de 90°, normalizada em [0, 360). */
export function nextRotation(rotation = 0, step = 90): number {
  return (((Math.round(rotation / step) * step + step) % 360) + 360) % 360;
}
