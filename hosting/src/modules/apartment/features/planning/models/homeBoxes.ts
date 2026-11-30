import {
  BOX_MODEL_ID,
  homeBoxSize,
  roomAt,
  type ApartmentPlan,
  type BoxPlacement,
  type HomeBox,
} from '@nossa-mudanca/planner-core';
import { normalizeDegrees, type Furniture } from './plan';

export const boxLabel = (box: HomeBox) =>
  box.name?.trim() ? `${box.code} · ${box.name}` : box.code;

export function projectHomeBoxes(plan: ApartmentPlan, boxes: readonly HomeBox[]) {
  const ids = new Set(plan.furniture.map(({ id }) => id));
  const byId = new Map<string, HomeBox>();
  const volumes: Furniture[] = [];
  for (const box of boxes) {
    let id = `box:${box.code}`;
    while (ids.has(id)) id = `:${id}`;
    ids.add(id);
    byId.set(id, box);
    const pose = box.placement;
    if (!pose) continue;
    const { x, z, y, roomId, rotation } = pose;
    volumes.push({
      id,
      name: boxLabel(box),
      kind: 'box',
      modelId: BOX_MODEL_ID,
      transport: 'none',
      x,
      z,
      rotation,
      roomId,
      elevation: y,
      ...homeBoxSize(box),
    });
  }
  return { byId, volumes };
}

export type BoxPoseEdit = Partial<Pick<BoxPlacement, 'x' | 'z' | 'rotation'>>;

export function manualBoxPose(
  rooms: ApartmentPlan['rooms'],
  current: BoxPlacement,
  edit: BoxPoseEdit,
  placedAt: string,
): BoxPlacement {
  const x = edit.x ?? current.x;
  const z = edit.z ?? current.z;
  const moved = x !== current.x || z !== current.z;
  return {
    ...current,
    x,
    z,
    auto: false,
    placedAt,
    roomId: roomAt(rooms, { x, y: z })?.id ?? current.roomId,
    y: moved ? 0 : current.y,
    rotation: normalizeDegrees(edit.rotation ?? current.rotation),
  };
}
