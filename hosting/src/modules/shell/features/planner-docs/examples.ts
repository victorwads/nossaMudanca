import {
  apartmentPlanSchema,
  furnitureSchema,
  personalModelId,
  personalModelSchema,
  roomSchema,
} from '@nossa-mudanca/planner-core';
import { materials } from '@nossa-mudanca/materials';

const json = (value: unknown) => JSON.stringify(value, null, 2);

/** Render the parsed payload, including defaults/normalizations of the production schemas. */
export function plannerExamples(names: { plan: string; room: string; sofa: string }) {
  const room = roomSchema.parse({
    id: 'living',
    name: names.room,
    kind: 'living',
    x: 0,
    y: 0,
    width: 4,
    depth: 3,
    outline: [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 4, y: 2 },
      { x: 3, y: 3 },
      { x: 0, y: 3 },
    ],
    walls: [{ a: { x: 0, y: 0 }, b: { x: 4, y: 0 } }],
  });
  const furniture = furnitureSchema.parse({
    id: 'sofa-1',
    name: names.sofa,
    kind: 'furniture',
    roomId: room.id,
    w: 2.25,
    d: 0.9,
    h: 0.85,
    x: 2,
    z: 1,
    rotation: 0,
    transport: 'truck',
    modelId: personalModelId('owner-id', 'sofa'),
    materialOverrides: { upholstery: 'blue-fabric' },
  });
  const plan = apartmentPlanSchema.parse({
    version: 1,
    name: names.plan,
    source: 'manual',
    rooms: [room],
    furniture: [furniture],
  });
  const model = {
    name: names.sofa,
    kind: 'sofa',
    defaultDims: { w: 2.25, d: 0.9, h: 0.85 },
    materialSlots: [
      { slot: 'upholstery', materialId: 'linen' },
      { slot: 'feet', materialId: 'wood' },
    ],
  };
  const procedural = personalModelSchema.parse({
    ...model,
    parts: [
      {
        slot: 'upholstery',
        center: [0, 0.25, 0],
        size: { width: 1, height: 0.5, depth: 1 },
        radius: 0.04,
      },
    ],
  });
  const glb = personalModelSchema.parse({ ...model, file: 'furniture/sofa.glb' });
  const material = materials.find(({ type }) => type === 'textured');
  return {
    plan: json(plan),
    room: json(room),
    furniture: json(furniture),
    procedural: json(procedural),
    glb: json(glb),
    material: json(material),
  };
}
