import {
  apartmentPlanSchema,
  catalogMaterialSchema,
  catalogModelSchema,
  furnitureSchema,
  roomSchema,
} from '@nossa-mudanca/planner-core';

const json = (value: unknown) => JSON.stringify(value, null, 2);

/** Render the parsed payload, including defaults/normalizations of the production schemas. */
export function plannerExamples(names: { plan: string; room: string; sofa: string; wood: string }) {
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
    modelId: 'sofa',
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
      { slot: 'upholstery', defaultMaterialId: 'linen' },
      { slot: 'feet', defaultMaterialId: 'wood' },
    ],
  };
  const procedural = catalogModelSchema.parse({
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
  const glb = catalogModelSchema.parse({ ...model, file: 'catalog/models/example.glb' });
  const material = catalogMaterialSchema.parse({
    name: names.wood,
    type: 'pbr',
    category: 'wood',
    color: '#b99f7e',
    roughness: 0.5,
    metalness: 0,
    clearcoat: 0.12,
    maps: { map: 'catalog/materials/example.png' },
  });
  return {
    plan: json(plan),
    room: json(room),
    furniture: json(furniture),
    procedural: json(procedural),
    glb: json(glb),
    material: json(material),
  };
}
