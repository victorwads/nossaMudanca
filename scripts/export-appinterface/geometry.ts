import {
  BoxGeometry,
  Mesh,
} from "../../../appinterface/node_modules/three/build/three.module.js";
import { shapeFurnitureMesh } from "../../../appinterface/src/furnitureGeometry";
import { getMaterial } from "../../packages/materials/src/index.js";
import type { MoveModel } from "../../packages/planner-core/src/index.js";

export type Part = {
  name: string;
  x: number;
  z: number;
  bottom: number;
  w: number;
  d: number;
  h: number;
  color: string;
  rotation?: number;
};
type Slot = MoveModel["materialSlots"][number];
export const round = (value: number) => Math.round(value * 1e6) / 1e6;
const minExtent = (value: number) => Math.max(1e-6, round(value));

function materialOf({ name, color }: Part): Omit<Slot, "slot"> {
  const label = name.toLowerCase();
  const rules: [RegExp, string][] = [
    [/plástico bolha/, "bubble-wrap"],
    [/papelão|caixa.*papelao/, "cardboard"],
    [/fita/, "packing-tape"],
    [/galão|reservatório translúcido/, "translucent-plastic"],
    [/vidro fumê/, "smoked-glass"],
    [/tela/, "screen-glass"],
    [/espelho/, "mirror"],
    [/vidro/, "clear-glass"],
    [/torneira|bica|ducha|ralo|cromad/, "chrome"],
    [/inox/, "brushed-steel"],
    [/forr|tecido|sofá|almofada|travesseiro|colchão|tapete|manta/, "linen"],
    [/vaso|cerâmica|cuba|lavatório/, "ceramic"],
    [/madeira|amadeirad|prateleira|tampo/, "varnished-wood"],
    [/geladeira|lavadora|fogão|micro-ondas|lava-louças|metal/, "painted-metal"],
    [/água/, "water"],
    [/mala|roda|rodinha|pneu/, "matte-plastic"],
  ];
  const materialId = rules.find(([re]) => re.test(label))?.[1] ?? "plastic";
  const material = getMaterial(materialId);
  if (!material) throw new Error(`Material não registrado: ${materialId}`);
  return {
    materialId,
    ...(material.type === "tintable" && /^#[0-9a-f]{6}$/i.test(color)
      ? { color }
      : {}),
  };
}

/** Approximate source meshes with the move-model contract's (rounded) box parts. */
function boundsOf(part: Part) {
  const { w, d, h, name } = part;
  const mesh = new Mesh(new BoxGeometry(w, h, d));
  try {
    shapeFurnitureMesh(mesh, name, w, h, d);
    const radius = "radius" in mesh.geometry ? Number(mesh.geometry.radius) : 0;
    mesh.geometry.scale(mesh.scale.x, mesh.scale.y, mesh.scale.z);
    mesh.geometry.rotateY(part.rotation ?? 0);
    mesh.geometry.computeBoundingBox();
    const { min, max } = mesh.geometry.boundingBox!;
    return {
      ...part,
      radius: round(Number.isFinite(radius) ? radius : 0),
      left: part.x + min.x,
      right: part.x + max.x,
      near: part.z + min.z,
      far: part.z + max.z,
      base: part.bottom + h / 2 + min.y,
      top: part.bottom + h / 2 + max.y,
    };
  } finally {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
}

export function modelGeometry(parts: readonly Part[]) {
  const bounds = parts.map(boundsOf);
  const minX = Math.min(...bounds.map((part) => part.left));
  const maxX = Math.max(...bounds.map((part) => part.right));
  const minZ = Math.min(...bounds.map((part) => part.near));
  const maxZ = Math.max(...bounds.map((part) => part.far));
  const bottom = Math.min(...bounds.map((part) => part.base));
  const top = Math.max(...bounds.map((part) => part.top));
  const x = (minX + maxX) / 2;
  const z = (minZ + maxZ) / 2;
  const defaultDims = {
    w: minExtent(maxX - minX),
    d: minExtent(maxZ - minZ),
    h: minExtent(top - bottom),
  };
  const slots = new Map<string, Slot>();
  const shapes = bounds.map((part) => {
    const material = materialOf(part);
    const key = `${material.materialId}-${material.color?.slice(1) ?? ""}`;
    let materialSlot = slots.get(key);
    if (!materialSlot) {
      materialSlot = { slot: `surface-${slots.size + 1}`, ...material };
      slots.set(key, materialSlot);
    }
    const size = {
      width: minExtent(part.right - part.left),
      height: minExtent(part.top - part.base),
      depth: minExtent(part.far - part.near),
    };
    const radius = round(
      Math.min(part.radius, size.width / 2, size.height / 2, size.depth / 2),
    );
    return {
      center: [
        round((part.left + part.right) / 2 - x),
        round((part.base + part.top) / 2 - bottom),
        round((part.near + part.far) / 2 - z),
      ] as const,
      size,
      slot: materialSlot.slot,
      ...(radius > 0 ? { radius } : {}),
    };
  });
  return {
    x,
    z,
    bottom,
    model: { defaultDims, parts: shapes, materialSlots: [...slots.values()] },
  };
}
