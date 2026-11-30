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
  surface: THREE.Material | THREE.Material[],
) {
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  const mesh = new THREE.Mesh(geometry, surface);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = bottom;
  return mesh;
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
