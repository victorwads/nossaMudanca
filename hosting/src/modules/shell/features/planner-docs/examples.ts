import {
  apartmentPlanSchema,
  createHomeFile,
  createModelFile,
  createPlanFile,
  FILE_VERSION,
  PLAN_FORMAT,
  planFileSchema,
  furnitureSchema,
  modelSlug,
  moveModelSchema,
  roomSchema,
} from '@nossa-mudanca/planner-core';
import { materials, encodeMaterial } from '@nossa-mudanca/materials';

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
    wallHeight: 2.5,
    ceilingHeight: 2.5,
    walls: [
      { id: 'north', a: { x: 0, y: 0 }, b: { x: 4, y: 0 }, thickness: 0.18, kind: 'full' },
      {
        a: { x: 4, y: 0 },
        b: { x: 4, y: 2 },
        thickness: 0.14,
        height: 0.7,
        kind: 'railing',
        railing: { height: 0.5 },
      },
    ],
    openings: [
      { wallId: 'north', type: 'door', offset: 0.2, width: 0.9, height: 2.1, sill: 0 },
      { wallId: 'north', type: 'window', offset: 1.75, width: 1.5, height: 1.2, sill: 0.9 },
    ],
    fixtures: [
      {
        id: 'shaft',
        kind: 'shaft',
        outline: [
          { x: 0, y: 2.6 },
          { x: 0.4, y: 2.6 },
          { x: 0.4, y: 3 },
          { x: 0, y: 3 },
        ],
        height: 2.5,
      },
    ],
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
    modelId: modelSlug(names.sofa),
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
  const procedural = moveModelSchema.parse({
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
  const glb = moveModelSchema.parse({ ...model, file: 'furniture/sofa.glb' });
  const material = materials.find(({ type }) => type === 'textured');
  const portable = createPlanFile(plan);
  const minimal = {
    format: PLAN_FORMAT,
    version: FILE_VERSION,
    units: 'meters',
    name: names.plan,
    rooms: [{ id: 'living', name: names.room, width: 4, depth: 3 }],
  };
  planFileSchema.parse(minimal);
  const id = modelSlug(names.sofa) ?? 'sofa';
  return {
    minimal: json(minimal),
    bundle: json(createHomeFile(plan, [{ ...procedural, id }])),
    plan: json(portable),
    room: json(portable.rooms[0]),
    furniture: json(portable.furniture[0]),
    procedural: json(createModelFile({ ...procedural, id })),
    glb: json(createModelFile({ ...glb, id })),
    material: json(material && encodeMaterial(material)),
  };
}
