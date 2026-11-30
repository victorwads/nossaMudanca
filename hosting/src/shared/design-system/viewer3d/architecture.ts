import * as THREE from 'three';
import { ceilingShapes, EPS, planPath, planShapes, slab } from './architecturePolygons';
import { addWindowTrim } from './windowTrim';
import { addRailing, wallFrame, wallHeight, wallsOf } from './architectureWalls';
import type { Scene3DFixture, Scene3DRoom, Viewer3DWallMode } from './types';

const CEILING_THICKNESS = 0.12;
const PARTITION_GAP = 0.15;
const FIXTURE_COLORS: Record<Scene3DFixture['kind'], string> = {
  shaft: '#ddd7cc',
  bbq: '#3e3e3c',
  counter: '#a09b92',
  column: '#ddd7cc',
  other: '#cdc7bb',
};

type Path = ReturnType<typeof planPath>;
interface Volume {
  path: Path;
  bottom: number;
  top: number;
}

function addCeilings(shell: THREE.Group, rooms: readonly Scene3DRoom[], surface: THREE.Material) {
  const levels = new Map<number, Path[]>();
  for (const room of rooms) {
    const spec = room.architecture;
    if (!spec || spec.ceilingHeight === null) continue;
    const height = spec.ceilingHeight ?? spec.height;
    const y = (room.elevation ?? 0) + height;
    const paths = levels.get(y) ?? [];
    paths.push(planPath(room.points));
    for (const fixture of spec.fixtures ?? [])
      if (fixture.kind === 'shaft' && (fixture.elevation ?? 0) + fixture.height >= height - EPS)
        paths.push(planPath(fixture.outline));
    for (const wall of wallsOf(room)) {
      if (wall.kind !== 'railing' && wallHeight(wall, spec.height, 'full') + EPS < height) continue;
      const frame = wallFrame(wall);
      if (frame) paths.push(frame.strip(-frame.thickness / 2, frame.length + frame.thickness / 2));
    }
    levels.set(y, paths);
  }
  for (const [y, paths] of levels)
    for (const shape of ceilingShapes(paths, PARTITION_GAP))
      shell.add(slab(shape, y, CEILING_THICKNESS, surface));
}

/** Continuous masonry in horizontal bands. Subtract each opening from the union,
 * so a coincident or overlapping partition cannot cover the opening again. */
export function buildArchitecture(
  rooms: readonly Scene3DRoom[],
  mode: Viewer3DWallMode,
  ceiling: boolean,
) {
  const shell = new THREE.Group();
  const cache = new Map<string, THREE.MeshStandardMaterial>();
  const material = (color: string) => {
    const surface = cache.get(color) ?? new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    cache.set(color, surface);
    return surface;
  };
  if (mode === 'none') return shell;
  if (ceiling) addCeilings(shell, rooms, material('#e9e8e3'));
  const solids: Volume[] = [];
  const openings: Volume[] = [];
  for (const room of rooms) {
    const spec = room.architecture;
    if (!spec) continue;
    const y = room.elevation ?? 0;
    const cutHeight = mode === 'half' ? spec.height / 2 : spec.height;
    for (const polygon of spec.wallFootprints ?? [])
      solids.push({ path: planPath(polygon), bottom: y, top: y + cutHeight });
    for (const wall of wallsOf(room)) {
      const frame = wallFrame(wall);
      if (!frame) continue;
      const height = wallHeight(wall, spec.height, mode);
      const { length, thickness, strip } = frame;
      const join = spec.walls ? 0 : thickness / 2;
      if (height > EPS)
        solids.push({ path: strip(-join, length + join), bottom: y, top: y + height });
      if (wall.kind === 'railing') {
        addRailing(shell, wall, frame, y + height, material('#363a3c'));
        continue;
      }
      for (const { type, offset, width, sill, height: openingHeight } of wall.openings ?? []) {
        const start = Math.max(-join, offset <= EPS ? -join : offset);
        const end = Math.min(
          length + join,
          offset + width >= length - EPS ? length + join : offset + width,
        );
        const head = Math.min(height, sill + openingHeight);
        if (end - start > EPS && head - sill > EPS) {
          if (type === 'window')
            addWindowTrim(
              shell,
              frame,
              start,
              end,
              y + sill,
              y + head,
              head < sill + openingHeight - EPS,
              material('#474c4e'),
            );
          openings.push({
            path: strip(start, end, thickness + 2 * EPS),
            bottom: y + sill,
            top: y + head,
          });
        }
      }
    }
    for (const fixture of spec.fixtures ?? []) {
      const base = fixture.elevation ?? 0;
      const height =
        mode === 'half' && (fixture.kind === 'column' || fixture.kind === 'shaft')
          ? Math.min(fixture.height, cutHeight - base)
          : fixture.height;
      if (height <= EPS) continue;
      const surface = material(fixture.color ?? FIXTURE_COLORS[fixture.kind]);
      for (const shape of planShapes([planPath(fixture.outline)]))
        shell.add(slab(shape, y + base, height, surface));
    }
  }
  const levels = [
    ...new Set([...solids, ...openings].flatMap(({ bottom, top }) => [bottom, top])),
  ].sort((a, b) => a - b);
  const masonry = material('#eeeae2');
  const section = mode === 'half' ? material('#766f63') : masonry;
  for (const [i, bottom] of levels.entries()) {
    const top = levels[i + 1];
    if (top === undefined || top - bottom <= EPS) continue;
    const active = (volume: Volume) => volume.bottom <= bottom + EPS && volume.top >= top - EPS;
    const shapes = planShapes(
      solids.filter(active).map(({ path }) => path),
      openings.filter(active).map(({ path }) => path),
    );
    for (const shape of shapes) shell.add(slab(shape, bottom, top - bottom, [section, masonry]));
  }
  return shell;
}
