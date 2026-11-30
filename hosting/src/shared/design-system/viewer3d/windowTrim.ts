import * as THREE from 'three';
import { type wallFrame } from './architectureWalls';

/** A slim reveal makes the window readable without filling the opening with an opaque pane. */
export function addWindowTrim(
  shell: THREE.Group,
  frame: NonNullable<ReturnType<typeof wallFrame>>,
  start: number,
  end: number,
  sill: number,
  head: number,
  cut: boolean,
  material: THREE.Material,
) {
  const width = end - start;
  const height = head - sill;
  const trim = Math.min(0.035, width / 5, height / 3);
  const add = (t: number, w: number, y: number, h: number) => {
    const [x, z] = frame.at(t);
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, Math.min(0.05, frame.thickness)),
      material,
    );
    mesh.position.set(x, y, z);
    mesh.rotation.y = frame.yaw;
    shell.add(mesh);
  };
  for (const t of [start + trim / 2, (start + end) / 2, end - trim / 2])
    add(t, trim, (sill + head) / 2, height);
  add((start + end) / 2, width, sill + trim / 2, trim);
  if (!cut) add((start + end) / 2, width, head - trim / 2, trim);
}
