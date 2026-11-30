import { z } from 'zod';
import {
  modelFields,
  modelPartsSchema,
  modelAssetSchema,
  moveModelSchema,
  type MoveModel,
} from '../moveModels.js';
import {
  apartmentPlanSchema,
  architecturalFixtureSchema,
  roomSchema,
  furnitureSchema,
  storedFurnitureFields,
  type ApartmentPlan,
  type Furniture,
  type Room,
} from '../schemas.js';

// Validate the normalized value with the production schema, retaining nested issue paths.
export function validateWith<S extends z.ZodType>(schema: S) {
  return (input: unknown, ctx: z.RefinementCtx): z.output<S> => {
    const result = schema.safeParse(input);
    if (result.success) return result.data;
    for (const { path, message } of result.error.issues)
      ctx.addIssue({ code: 'custom', path, message });
    return z.NEVER;
  };
}

export const FILE_VERSION = 2;
export const PLAN_FORMAT = 'nossa-mudanca/plan';
export const MODEL_FORMAT = 'nossa-mudanca/model';
export const fileHeader = {
  version: z.literal(FILE_VERSION),
  units: z.literal('meters').default('meters'),
};
export const dimensionsSchema = z.strictObject({
  width: z.number().positive(),
  depth: z.number().positive(),
  height: z.number().positive(),
});
export const encodeDimensions = ({ w, d, h }: Pick<Furniture, 'w' | 'd' | 'h'>) => ({
  width: w,
  depth: d,
  height: h,
});
export const decodeDimensions = ({ width, depth, height }: z.infer<typeof dimensionsSchema>) => ({
  w: width,
  d: depth,
  h: height,
});

const { defaultDims, ...commonModelFields } = modelFields;
const modelLengths = defaultDims.shape;
export const portableModelFields = {
  ...commonModelFields,
  defaultDimensions: z.strictObject({
    width: modelLengths.w,
    depth: modelLengths.d,
    height: modelLengths.h,
  }),
  file: modelAssetSchema.optional(),
  parts: modelPartsSchema.optional(),
};
export const portableModelDefinitionSchema = z
  .object(portableModelFields)
  .refine(
    ({ file, parts }) => !!file !== !!parts,
    'Provide exactly one of file (a .glb path) or parts (box geometry).',
  )
  .transform(({ defaultDimensions, ...model }) => ({
    ...model,
    defaultDims: decodeDimensions(defaultDimensions),
  }))
  .transform(validateWith(moveModelSchema));
export function encodeModelDefinition(model: MoveModel) {
  const { defaultDims: size, ...rest } = moveModelSchema.parse(model);
  return { ...rest, defaultDimensions: encodeDimensions(size) };
}

// Explicit allowlists: no flooring calculator state, Firestore audit fields or future storage-only fields.
const roomFields = roomSchema.shape;
const fixtureSchema = architecturalFixtureSchema
  .extend({ kind: z.enum(['shaft', 'barbecue', 'counter', 'column', 'other']) })
  .strict();
const fixtureKind = (kind: 'shaft' | 'bbq' | 'counter' | 'column' | 'other') =>
  kind === 'bbq' ? ('barbecue' as const) : kind;
const portableRoomFields = z.object({
  id: roomFields.id,
  name: roomFields.name,
  kind: roomFields.kind.default('living'),
  x: roomFields.x.default(0),
  y: roomFields.y.default(0),
  width: roomFields.width,
  depth: roomFields.depth,
  outline: roomFields.outline,
  labelPoint: roomFields.labelPoint,
  walls: roomFields.walls,
  openings: roomFields.openings,
  fixtures: z.array(fixtureSchema).optional(),
  wallHeight: roomFields.wallHeight,
  ceilingHeight: roomFields.ceilingHeight,
  wallFootprints: roomFields.wallFootprints,
  exteriorEdges: roomFields.externalFaces,
  publishedAreaSquareMeters: roomFields.publishedArea,
  measurementNote: roomFields.measurementNote,
  enabled: roomFields.enabled,
});
export function encodeRoom(room: Room) {
  return portableRoomFields.parse({
    ...room,
    exteriorEdges: room.externalFaces,
    publishedAreaSquareMeters: room.publishedArea,
    fixtures: room.fixtures?.map((f) => ({ ...f, kind: fixtureKind(f.kind) })),
  });
}
const portableRoomSchema = portableRoomFields
  .strict()
  .transform(({ fixtures, exteriorEdges, publishedAreaSquareMeters, ...room }) => ({
    ...room,
    fixtures: fixtures?.map((f) => ({
      ...f,
      kind: f.kind === 'barbecue' ? ('bbq' as const) : f.kind,
    })),
    externalFaces: exteriorEdges,
    publishedArea: publishedAreaSquareMeters,
  }))
  .transform(validateWith(roomSchema));

const furnitureFields = storedFurnitureFields.shape;
export const portableFurnitureSchema = z.strictObject({
  id: furnitureFields.id,
  name: furnitureFields.name,
  roomId: furnitureFields.roomId,
  kind: furnitureFields.kind.default('furniture'),
  dimensions: dimensionsSchema,
  x: furnitureFields.x.default(0),
  z: furnitureFields.z.default(0),
  rotationDegrees: furnitureFields.rotation.default(0),
  transport: furnitureFields.transport.default('none'),
  modelId: furnitureFields.modelId,
  materialId: furnitureFields.materialId,
  materialOverrides: furnitureFields.materialOverrides,
  weightKg: furnitureFields.weightKg,
  elevation: furnitureFields.elevation,
  color: furnitureFields.color,
  notes: furnitureFields.notes,
});
export function encodeFurniture(item: Furniture) {
  const { w, d, h, rotation, ...rest } = furnitureSchema.parse(item);
  return portableFurnitureSchema.parse({
    ...rest,
    dimensions: encodeDimensions({ w, d, h }),
    rotationDegrees: rotation,
  });
}
const portablePlanFields = {
  name: apartmentPlanSchema.shape.name,
  rooms: z.array(portableRoomSchema).min(1),
  furniture: z
    .array(
      portableFurnitureSchema.transform(({ dimensions, rotationDegrees, ...item }) => ({
        ...item,
        ...decodeDimensions(dimensions),
        rotation: rotationDegrees,
      })),
    )
    .default([]),
  defaultBoxRoomId: apartmentPlanSchema.shape.defaultBoxRoomId,
  measurementNote: apartmentPlanSchema.shape.measurementNote,
};
export const portablePlanSchema = z
  .strictObject(portablePlanFields)
  .transform((plan) => ({ ...plan, version: 1 as const }))
  .transform(validateWith(apartmentPlanSchema));
export const planFileSchema = z
  .strictObject({ format: z.literal(PLAN_FORMAT), ...fileHeader, ...portablePlanFields })
  .transform(({ format: _format, units: _units, ...plan }) => ({ ...plan, version: 1 as const }))
  .transform(validateWith(apartmentPlanSchema));
export function encodePlan(plan: ApartmentPlan) {
  const { name, rooms, furniture, defaultBoxRoomId, measurementNote } =
    apartmentPlanSchema.parse(plan);
  return {
    name,
    rooms: rooms.map(encodeRoom),
    furniture: furniture.map(encodeFurniture),
    defaultBoxRoomId,
    measurementNote,
  };
}
export function createPlanFile(plan: ApartmentPlan) {
  return {
    format: PLAN_FORMAT,
    version: FILE_VERSION,
    units: 'meters' as const,
    ...encodePlan(plan),
  };
}
