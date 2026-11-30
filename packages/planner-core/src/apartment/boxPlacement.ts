import { z } from 'zod';
import type { ApartmentPlan, Point, Room } from '../schemas.js';
import { boxToTruckItem, type TruckBoxInput } from '../truck/items.js';
import { rotatedFootprint } from './furniture.js';
import { boundsOf, intersectionArea, outlineOf, roomArea, type Bounds } from './geometry.js';

export const boxPlacementSchema = z.object({
  x: z.number(),
  z: z.number(),
  /** Nível: altura da base em metros (0 = piso). */
  y: z.number().nonnegative(),
  rotation: z.number(),
  roomId: z.string().min(1),
  auto: z.boolean(),
  placedAt: z.iso.datetime(),
});

export type BoxPlacement = z.infer<typeof boxPlacementSchema>;

export interface HomeBox extends TruckBoxInput {
  destinationRoomId?: string;
  placement?: BoxPlacement;
}

type Home = Pick<ApartmentPlan, 'rooms' | 'furniture' | 'defaultBoxRoomId'>;
type Pose = Pick<BoxPlacement, 'x' | 'y' | 'z' | 'rotation'>;
interface Size {
  w: number;
  d: number;
  h: number;
}
interface Volume {
  polygon: Point[];
  bounds: Bounds;
  bottom: number;
  top: number;
}
interface Column {
  pose: Pose;
  size: Size;
  count: number;
}

const EPS = 1e-7;
const GAP = 0.02;
export const MAX_HOME_BOX_STACK = 3;
const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export const boxRooms = (rooms: readonly Room[]) => rooms.filter((room) => room.enabled !== false);

export function defaultBoxRoom(rooms: readonly Room[], configured?: string): Room | undefined {
  const active = boxRooms(rooms);
  const largest = [...active].sort((a, b) => roomArea(b) - roomArea(a) || order(a.id, b.id));
  return (
    active.find(({ id }) => id === configured) ??
    largest.find(({ kind }) => kind === 'living') ??
    largest[0]
  );
}

export function homeBoxSize(box: HomeBox): Size {
  const { w, l, h } = boxToTruckItem(box);
  return { w, d: l, h };
}

function volume(polygon: Point[], bottom: number, top: number): Volume {
  return { polygon, bounds: boundsOf(polygon), bottom, top };
}

function obstacleVolumes(plan: Home): Volume[] {
  const walls = plan.rooms.flatMap((room) => {
    const outline = outlineOf(room);
    const footprints = room.wallFootprints ?? [];
    const segments =
      room.walls ??
      (footprints.length
        ? []
        : outline.flatMap((a, i) => {
            const b = outline[(i + 1) % outline.length];
            return b ? [{ a, b, thickness: 0.12 }] : [];
          }));
    // Não obstruir passagens: mesmo em vãos, a faixa da parede fica livre de caixas.
    const strips = segments.flatMap(({ a, b, thickness = 0.12 }) => {
      const w = Math.hypot(b.x - a.x, b.y - a.y);
      if (w < EPS) return [];
      return [
        rotatedFootprint({
          x: (a.x + b.x) / 2,
          z: (a.y + b.y) / 2,
          w: w + thickness,
          d: thickness,
          rotation: (-Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
        }),
      ];
    });
    return [...footprints, ...strips].map((polygon) => volume(polygon, 0, Infinity));
  });
  return [
    ...walls,
    ...plan.rooms.flatMap((room) =>
      (room.fixtures ?? []).map((fixture) =>
        volume(fixture.outline, fixture.elevation ?? 0, (fixture.elevation ?? 0) + fixture.height),
      ),
    ),
    ...plan.furniture.map((item) =>
      volume(rotatedFootprint(item), item.elevation ?? 0, (item.elevation ?? 0) + item.h),
    ),
  ];
}

const overlap = (a: Bounds, b: Bounds) =>
  a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;

function fits(pose: Pose, size: Size, room: Room, obstacles: readonly Volume[]) {
  const ceiling =
    room.ceilingHeight === null ? Infinity : (room.ceilingHeight ?? room.wallHeight ?? 2.5);
  if (pose.y + size.h > ceiling + EPS) return false;
  const candidate = volume(rotatedFootprint({ ...pose, ...size }), pose.y, pose.y + size.h);
  return (
    intersectionArea(candidate.polygon, outlineOf(room)) >= size.w * size.d - EPS &&
    !obstacles.some(
      (obstacle) =>
        Math.min(candidate.top, obstacle.top) - Math.max(candidate.bottom, obstacle.bottom) > EPS &&
        overlap(candidate.bounds, obstacle.bounds) &&
        intersectionArea(candidate.polygon, obstacle.polygon) > EPS,
    )
  );
}

/** Mantém as colunas existentes: só empilha sobre uma base inteira e contínua. */
function floorPose(size: Size, room: Room, obstacles: readonly Volume[]): Pose | undefined {
  const outline = outlineOf(room);
  const bounds = boundsOf(outline);
  const near = obstacles.filter(
    ({ bounds: other, bottom, top }) => overlap(other, bounds) && bottom < size.h && top > EPS,
  );
  // Bordas de obstáculos alinham colunas lado a lado. A malha cobre espaços em paredes oblíquas.
  const axes = (min: number, max: number, half: number, edges: number[]) => {
    const start = min + half;
    const end = max - half;
    const step = Math.max(0.05, (max - min) / 150);
    return [
      ...new Set([
        start,
        end,
        ...edges,
        ...Array.from(
          { length: Math.max(0, Math.floor((end - start) / step)) },
          (_, i) => start + step * (i + 1),
        ),
      ]),
    ]
      .filter((value) => value >= start - EPS && value <= end + EPS)
      .sort((a, b) => a - b);
  };
  const first = (rotation: number) => {
    const hw = (rotation ? size.d : size.w) / 2;
    const hd = (rotation ? size.w : size.d) / 2;
    const xs = axes(
      bounds.minX,
      bounds.maxX,
      hw,
      near.flatMap(({ bounds: b }) => [b.minX - hw - GAP, b.maxX + hw + GAP]),
    );
    const zs = axes(
      bounds.minY,
      bounds.maxY,
      hd,
      near.flatMap(({ bounds: b }) => [b.minY - hd - GAP, b.maxY + hd + GAP]),
    );
    for (const z of zs)
      for (const x of xs) {
        const pose = { x, z, y: 0, rotation };
        if (fits(pose, size, room, near)) return pose;
      }
    return undefined;
  };
  return first(0) ?? (size.w === size.d ? undefined : first(90));
}

/** Calcula só posições novas (ou automáticas no modo explícito de reposicionamento). */
export function placeHomeBoxes(
  plan: Home,
  boxes: readonly HomeBox[],
  placedAt: string,
  reflow = false,
) {
  const rooms = new Map(boxRooms(plan.rooms).map((room) => [room.id, room]));
  const fallback = defaultBoxRoom(plan.rooms, plan.defaultBoxRoomId);
  const target = (box: HomeBox) => rooms.get(box.destinationRoomId ?? '') ?? fallback;
  const obstacles = obstacleVolumes(plan);
  const placements = new Map<string, BoxPlacement | null>();
  const columns = new Map<string, Column[]>();
  const fixed = boxes.filter((box) => box.placement && !(reflow && box.placement.auto));
  const pending = boxes.filter((box) => !box.placement || (reflow && box.placement.auto));
  const unplaced: string[] = [];

  function occupy(pose: Pose, size: Size, roomId: string, canStack: boolean) {
    obstacles.push(volume(rotatedFootprint({ ...pose, ...size }), pose.y, pose.y + size.h));
    const options = columns.get(roomId) ?? [];
    const match = options.find(
      ({ pose: p, size: s }) =>
        p.x === pose.x &&
        p.z === pose.z &&
        p.rotation === pose.rotation &&
        Math.abs(p.y + s.h - pose.y) < EPS,
    );
    if (canStack && match) {
      match.pose = pose;
      match.size = size;
      match.count++;
    } else if (canStack && pose.y === 0) {
      options.push({ pose, size, count: 1 });
    }
    columns.set(roomId, options);
  }

  fixed.sort((a, b) => (a.placement?.y ?? 0) - (b.placement?.y ?? 0) || order(a.code, b.code));
  for (const box of fixed)
    if (box.placement) {
      occupy(box.placement, homeBoxSize(box), box.placement.roomId, box.placement.auto);
    }

  pending.sort((a, b) => {
    const as = homeBoxSize(a),
      bs = homeBoxSize(b);
    return (
      order(target(a)?.id ?? '', target(b)?.id ?? '') ||
      bs.w * bs.d - as.w * as.d ||
      order(a.code, b.code)
    );
  });
  for (const box of pending) {
    const room = target(box);
    const size = homeBoxSize(box);
    let pose: Pose | undefined;
    if (room) {
      for (const column of columns.get(room.id) ?? []) {
        if (
          column.count >= MAX_HOME_BOX_STACK ||
          size.w > column.size.w + EPS ||
          size.d > column.size.d + EPS
        )
          continue;
        const atop = { ...column.pose, y: column.pose.y + column.size.h };
        if (fits(atop, size, room, obstacles)) {
          pose = atop;
          break;
        }
      }
      pose ??= floorPose(size, room, obstacles);
    }
    if (pose && room) {
      const placement = { ...pose, roomId: room.id, auto: true, placedAt };
      placements.set(box.code, placement);
      occupy(pose, size, room.id, true);
    } else {
      unplaced.push(box.code);
      if (box.placement) placements.set(box.code, null);
    }
  }
  return { placements, unplaced };
}
