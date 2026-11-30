import Clipper from 'clipper-lib';
import * as THREE from 'three';
import type { FloorPoint } from './types';

const SCALE = 1e6;
export const EPS = 1e-6;

export function planPath(points: readonly FloorPoint[]): Clipper.Path {
  const path = points.map(([x, z]) => ({ X: Math.round(x * SCALE), Y: Math.round(z * SCALE) }));
  if (!Clipper.Clipper.Orientation(path)) path.reverse();
  return path;
}

const vectors = (path: Clipper.Path) =>
  path.map(({ X, Y }) => new THREE.Vector2(X / SCALE, -Y / SCALE));

export function planShapes(solids: Clipper.Paths, cuts: Clipper.Paths = []) {
  const clip = new Clipper.Clipper();
  const tree = new Clipper.PolyTree();
  clip.AddPaths(solids, Clipper.PolyType.ptSubject, true);
  clip.AddPaths(cuts, Clipper.PolyType.ptClip, true);
  const fill = Clipper.PolyFillType.pftNonZero;
  clip.Execute(
    cuts.length ? Clipper.ClipType.ctDifference : Clipper.ClipType.ctUnion,
    tree,
    fill,
    fill,
  );
  return Clipper.JS.PolyTreeToExPolygons(tree).map(({ outer, holes }) => {
    const shape = new THREE.Shape(vectors(outer));
    for (const hole of holes) shape.holes.push(new THREE.Path(vectors(hole)));
    return shape;
  });
}

export function slab(
  shape: THREE.Shape,
  bottom: number,
  height: number,
  surface: THREE.Material | readonly [caps: THREE.Material, sides: THREE.Material],
) {
  const extrusion = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  const part = new THREE.Group();
  part.rotation.x = -Math.PI / 2;
  part.position.y = bottom;
  if (surface instanceof THREE.Material || surface[0] === surface[1]) {
    part.add(new THREE.Mesh(extrusion, surface instanceof THREE.Material ? surface : surface[0]));
    return part;
  }

  // The path tracer flattens one material per mesh. Split the non-indexed extrusion
  // here so caps and sides keep their own colors without shifting the scene material table.
  const attributes = ['position', 'normal', 'uv'] as const;
  for (const { start, count, materialIndex } of extrusion.groups) {
    const geometry = new THREE.BufferGeometry();
    for (const name of attributes) {
      const { array, itemSize } = extrusion.getAttribute(name);
      geometry.setAttribute(
        name,
        new THREE.BufferAttribute(
          array.slice(start * itemSize, (start + count) * itemSize),
          itemSize,
        ),
      );
    }
    part.add(new THREE.Mesh(geometry, materialIndex === 0 ? surface[0] : surface[1]));
  }
  extrusion.dispose();
  return part;
}

/** Close partition-width gaps at one ceiling level without taking the bounding rectangle. */
export function ceilingShapes(paths: Clipper.Paths, gap: number) {
  const offset = (paths: Clipper.Paths, delta: number) => {
    const clip = new Clipper.ClipperOffset(2);
    const result: Clipper.Paths = [];
    clip.AddPaths(paths, Clipper.JoinType.jtMiter, Clipper.EndType.etClosedPolygon);
    clip.Execute(result, delta * SCALE);
    return result;
  };
  // Union the original paths back in: small or acute outline details must not disappear.
  return planShapes([...paths, ...offset(offset(paths, gap), -gap)]);
}
