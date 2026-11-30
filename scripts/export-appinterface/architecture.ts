import { PARAPET } from "../../../appinterface/src/balconyRail";
import { outlineGaps } from "../../../appinterface/src/wallMass";
import {
  BARBECUE,
  SLIDING_DOORS,
  WINDOWS,
} from "../../../appinterface/src/windows";
import {
  outlineOf,
  type ArchitecturalFixture,
  type Opening,
  type Point,
  type Room,
  type Segment,
  type Wall,
} from "../../packages/planner-core/src/index.js";
import type { Room as SourceRoom } from "../../../appinterface/src/types";
import { round } from "./geometry.js";

const HEIGHT = 2.5;
const EPS = 1e-5;
const point = (x: number, y: number): Point => ({ x: round(x), y: round(y) });
const edges = (path: Point[]) =>
  path.map((a, i) => ({ a, b: path[(i + 1) % path.length] }));

function frame({ a, b }: Segment) {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const ux = (b.x - a.x) / length;
  const uy = (b.y - a.y) / length;
  return {
    length,
    t: (p: Point) => (p.x - a.x) * ux + (p.y - a.y) * uy,
    side: (p: Point) => -(p.x - a.x) * uy + (p.y - a.y) * ux,
    at: (t: number, n = 0) =>
      point(a.x + t * ux - n * uy, a.y + t * uy + n * ux),
  };
}

function masonry(seg: Segment, outline: Point[], nearby: Segment[]): Wall {
  const f = frame(seg);
  const perimeter = edges(outline);
  const face = perimeter.find(
    ({ a, b }) =>
      Math.abs(f.side(a)) < EPS &&
      Math.abs(f.side(b)) < EPS &&
      Math.min(f.t(a), f.t(b)) <= EPS &&
      Math.max(f.t(a), f.t(b)) >= f.length - EPS,
  );
  if (!face) return { ...seg, thickness: 0.12, kind: "full" };
  const signedArea = perimeter.reduce(
    (sum, { a, b }) => sum + a.x * b.y - a.y * b.x,
    0,
  );
  const outward = -Math.sign(signedArea * (f.t(face.b) - f.t(face.a)));
  const opposite = nearby.flatMap(({ a, b }) => {
    const distance = outward * f.side(a);
    const overlap =
      Math.min(f.length, Math.max(f.t(a), f.t(b))) -
      Math.max(0, Math.min(f.t(a), f.t(b)));
    return distance >= 0.06 &&
      distance <= 0.28 &&
      Math.abs(f.side(a) - f.side(b)) < EPS &&
      overlap > 0.08
      ? [distance]
      : [];
  });
  const thickness = round(opposite.length ? Math.min(...opposite) : 0.14);
  return {
    a: f.at(0, (outward * thickness) / 2),
    b: f.at(f.length, (outward * thickness) / 2),
    thickness,
    kind: "full",
  };
}

function shaftFixtures(walls: readonly Segment[]): ArchitecturalFixture[] {
  const q = BARBECUE;
  const front = walls.find(
    ({ a, b }) => Math.abs(a.x - q.x) < EPS && Math.abs(b.x - q.x) < EPS,
  );
  if (!front) return [];
  const rear = walls.find(
    ({ a, b }) =>
      Math.abs(a.y - b.y) < EPS &&
      (a.x === q.x || b.x === q.x) &&
      Math.max(a.x, b.x) > q.x + 0.5,
  );
  if (!rear) return [];
  const x = q.x;
  const back = Math.max(rear.a.x, rear.b.x);
  const near = Math.min(front.a.y, front.b.y);
  const far = Math.max(front.a.y, front.b.y);
  const left = q.y - q.width / 2;
  const right = q.y + q.width / 2;
  const head = q.bottom + q.height;
  const block = (
    id: string,
    kind: ArchitecturalFixture["kind"],
    a: number,
    b: number,
    c: number,
    d: number,
    height: number,
    elevation = 0,
  ): ArchitecturalFixture => ({
    id,
    kind,
    outline: [point(a, c), point(b, c), point(b, d), point(a, d)],
    height,
    elevation,
  });
  return [
    block("shaft-before", "shaft", x, back, near, left, HEIGHT),
    block("shaft-after", "shaft", x, back, right, far, HEIGHT),
    block("shaft-base", "shaft", x, back, left, right, q.bottom),
    block("shaft-head", "shaft", x, back, left, right, HEIGHT - head, head),
    block("bbq-firebox", "bbq", x + 0.5, back, left, right, q.height, q.bottom),
    block("bbq-sill", "bbq", x - 0.02, x + 0.5, left, right, 0.05, q.bottom),
  ];
}

export function exportArchitecture(
  rooms: Room[],
  sourceRooms: SourceRoom[],
): Room[] {
  return rooms.map((room, ri) => {
    const outline = outlineOf(room);
    const source = sourceRooms[ri];
    if (!source || !room.walls)
      return { ...room, outline, wallHeight: HEIGHT, ceilingHeight: HEIGHT };
    const nearby = rooms
      .filter((r) => r !== room)
      .flatMap((r) => edges(outlineOf(r)));
    const balcony = room.kind === "balcony" && room.wallFootprints?.[0];
    const fixtures = balcony ? shaftFixtures(room.walls) : [];
    const openings: Opening[] = [];
    const walls: Wall[] = [];
    const add = (wall: Wall) => {
      const id = `wall-${walls.length + 1}`;
      walls.push({ ...wall, id });
      return id;
    };
    const front = balcony && {
      min: Math.min(...balcony.map((p) => p.y)),
      max: Math.max(...balcony.map((p) => p.y)),
    };
    room.walls.forEach((seg, index) => {
      const f = frame(seg);
      if (!(f.length > EPS)) return;
      if (
        front &&
        [seg.a, seg.b].every(({ y }) => Math.abs(y - front.max) < EPS)
      )
        return;
      const shaft =
        fixtures.length > 0 &&
        ((Math.abs(seg.a.x - BARBECUE.x) < EPS &&
          Math.abs(seg.b.x - BARBECUE.x) < EPS) ||
          (Math.abs(seg.a.y - seg.b.y) < EPS &&
            Math.min(seg.a.x, seg.b.x) === BARBECUE.x &&
            Math.max(seg.a.x, seg.b.x) > BARBECUE.x));
      if (shaft) return;
      const wallId = add(masonry(seg, outline, nearby));
      for (const w of WINDOWS.filter(
        (w) => w.roomId === room.id && w.wall === index,
      )) {
        const center = w.center ?? f.length / 2;
        const offset = Math.max(0, center - w.width / 2);
        const width = Math.min(f.length, center + w.width / 2) - offset;
        if (width > EPS)
          openings.push({
            wallId,
            type: "window",
            offset: round(offset),
            width: round(width),
            height: w.height,
            sill: w.sill,
          });
      }
    });
    if (balcony && front) {
      const xs = balcony.map((p) => p.x);
      const y = (front.min + front.max) / 2;
      add({
        a: point(Math.min(...xs), y),
        b: point(Math.max(...xs), y),
        thickness: round(front.max - front.min),
        kind: "railing",
        height: PARAPET,
        railing: { height: 0.5, postSpacing: 1.2 },
      });
    }
    const doors = room.id === "pdf-sala" ? SLIDING_DOORS : [];
    for (const gap of outlineGaps(source)) {
      const f = frame(gap);
      const segment = { a: f.at(gap.t0), b: f.at(gap.t1) };
      const width = round(gap.t1 - gap.t0);
      if (
        doors.some(
          (door) =>
            Math.abs(f.side(door.a)) < EPS &&
            Math.abs(f.side(door.b)) < EPS &&
            Math.min(f.t(door.a), f.t(door.b)) < gap.t1 &&
            Math.max(f.t(door.a), f.t(door.b)) > gap.t0,
        )
      )
        continue;
      if (width <= 0.05 || width > 1.2) continue;
      const wallId = add(masonry(segment, outline, nearby));
      openings.push({
        wallId,
        type: "door",
        offset: 0,
        width,
        sill: 0,
        height: 2.1,
      });
    }
    for (const door of doors) {
      const f = frame(door);
      // The glass door spans past the living/kitchen split, on the same partition face.
      const wallId = add({
        a: f.at(0, -0.12),
        b: f.at(f.length, -0.12),
        thickness: 0.24,
      });
      openings.push({
        wallId,
        type: "door",
        offset: 0,
        width: round(f.length),
        sill: 0,
        height: door.height,
      });
    }
    return {
      ...room,
      outline,
      walls,
      openings,
      fixtures,
      wallHeight: HEIGHT,
      ceilingHeight: HEIGHT,
      ...(balcony ? { wallFootprints: room.wallFootprints?.slice(1) } : {}),
    };
  });
}
