import { roomAt, type Furniture, type FurnitureKind, type Room } from '../../packages/planner-core/src/index.js';
import type { FurniturePose } from './privateProject.js';

/**
 * Móvel de catálogo (um conjunto do appinterface reduzido ao seu volume envolvente).
 * pivotX/pivotZ é o ponto que as poses salvas do appinterface movem e giram;
 * offsetX/offsetZ leva do pivô ao centro do volume (antes da rotação).
 */
export interface FurnitureCatalogEntry {
  id: string;
  name: string;
  kind: FurnitureKind;
  roomId: string;
  source: string;
  pivotX: number;
  pivotZ: number;
  offsetX: number;
  offsetZ: number;
  w: number;
  d: number;
  h: number;
  elevation: number;
  goesInTruck: boolean;
  weightKg?: number;
  color?: string;
  /** Sem pose própria, acompanha a pose deste móvel (ex.: home theater segue o rack). */
  anchorId?: string;
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;

/** Pose de um acessório preso a outro móvel (igual a transformedFurniture do appinterface). */
function anchoredPose(
  entry: FurnitureCatalogEntry,
  anchor: FurnitureCatalogEntry,
  pose: FurniturePose,
): FurniturePose {
  const a = (pose.rotation * Math.PI) / 180,
    dx = entry.pivotX - anchor.pivotX,
    dz = entry.pivotZ - anchor.pivotZ;
  return {
    x: pose.x + dx * Math.cos(a) + dz * Math.sin(a),
    z: pose.z - dx * Math.sin(a) + dz * Math.cos(a),
    rotation: pose.rotation,
    ...(pose.height !== undefined
      ? { height: pose.height + entry.elevation - anchor.elevation }
      : {}),
  };
}

/**
 * Posiciona os móveis do catálogo cujo cômodo existe na planta, aplicando as poses salvas
 * (x, z, rotation em graus, height = altura da base). O roomId passa a ser o cômodo onde o
 * centro do móvel ficou (a pose pode tê-lo levado para outro cômodo).
 */
export function furnitureFromCatalog(
  rooms: Room[],
  catalog: readonly FurnitureCatalogEntry[],
  poses: Record<string, FurniturePose> = {},
): Furniture[] {
  const roomIds = new Set(rooms.map((r) => r.id));
  const byId = new Map(catalog.map((e) => [e.id, e]));
  return catalog
    .filter((e) => roomIds.has(e.roomId))
    .map((e) => {
      const anchor = e.anchorId !== undefined ? byId.get(e.anchorId) : undefined;
      const anchorPose = e.anchorId !== undefined ? poses[e.anchorId] : undefined;
      const pose: FurniturePose = poses[e.id] ??
        (anchor && anchorPose ? anchoredPose(e, anchor, anchorPose) : undefined) ?? {
          x: e.pivotX,
          z: e.pivotZ,
          rotation: 0,
        };
      const a = (pose.rotation * Math.PI) / 180,
        c = Math.cos(a),
        s = Math.sin(a);
      const x = round(pose.x + e.offsetX * c + e.offsetZ * s),
        z = round(pose.z - e.offsetX * s + e.offsetZ * c);
      const furniture: Furniture = {
        id: e.id,
        name: e.name,
        kind: e.kind,
        roomId: roomAt(rooms, { x, y: z })?.id ?? e.roomId,
        w: e.w,
        d: e.d,
        h: e.h,
        x,
        z,
        rotation: round(pose.rotation),
        transport: e.goesInTruck ? 'truck' : 'none',
      };
      const elevation = round(Math.max(0, pose.height ?? e.elevation));
      if (elevation > 0) furniture.elevation = elevation;
      if (e.weightKg !== undefined) furniture.weightKg = e.weightKg;
      if (e.color !== undefined) furniture.color = e.color;
      return furniture;
    });
}
