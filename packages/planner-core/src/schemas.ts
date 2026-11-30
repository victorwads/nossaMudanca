import { z } from 'zod';

// No zod 4, z.number() já rejeita NaN e infinito.
const finite = z.number();
const positive = z.number().positive();
const nonNegative = z.number().nonnegative();

export const pointSchema = z.object({ x: finite, y: finite });
export const segmentSchema = z.object({ a: pointSchema, b: pointSchema });

const wallKind = z.enum(['full', 'half', 'railing']);
export const wallSchema = segmentSchema.extend({
  id: z.string().min(1).optional(),
  thickness: positive.optional(),
  height: nonNegative.optional(),
  kind: wallKind.optional(),
  railing: z.object({ height: positive, postSpacing: positive.optional() }).optional(),
});

export const openingSchema = z.object({
  wallId: z.string().min(1),
  type: z.enum(['door', 'window']),
  offset: nonNegative,
  width: positive,
  height: positive,
  sill: nonNegative,
});

export const architecturalFixtureSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['shaft', 'bbq', 'counter', 'column', 'other']),
  outline: z.array(pointSchema).min(3),
  height: positive,
  elevation: nonNegative.optional(),
});

export const ROOM_KINDS = ['living', 'bedroom', 'kitchen', 'bathroom', 'balcony', 'hall'] as const;

/** Cômodo em metros, no formato do appinterface (planta vista de cima: x à direita, y para baixo). */
export const roomSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    kind: z.enum(ROOM_KINDS),
    x: finite,
    y: finite,
    width: positive,
    depth: positive,
    outline: z.array(pointSchema).min(3).optional(),
    labelPoint: pointSchema.optional(),
    walls: z.array(wallSchema).optional(),
    openings: z.array(openingSchema).optional(),
    fixtures: z.array(architecturalFixtureSchema).optional(),
    /** Alturas em metros a partir do piso; null indica cômodo sem teto. */
    wallHeight: positive.optional(),
    ceilingHeight: positive.nullable().optional(),
    externalFaces: z.array(segmentSchema).optional(),
    wallFootprints: z.array(z.array(pointSchema)).optional(),
    publishedArea: nonNegative.optional(),
    measurementNote: z.string().optional(),
    enabled: z.boolean().optional(),
    baseboard: z.boolean().optional(),
    doorWidth: nonNegative.optional(),
    // Assentamento do piso (appinterface): guardados para não perder dados na ida e volta.
    angle: finite.optional(),
    offset: finite.optional(),
    customOffset: z.boolean().optional(),
    gridShift: finite.optional(),
    gridShiftVertical: finite.optional(),
    rowShifts: z.record(z.string(), finite).optional(),
    startEdge: z.enum(['center', 'left', 'right']).optional(),
    startVertical: z.enum(['center', 'top', 'bottom']).optional(),
  })
  .superRefine((room, ctx) => {
    const walls = new Map<string, z.infer<typeof wallSchema>>();
    room.walls?.forEach((wall, i) => {
      if (wall.id === undefined) return;
      if (walls.has(wall.id))
        ctx.addIssue({ code: 'custom', path: ['walls', i, 'id'], message: 'Duplicate wall id' });
      walls.set(wall.id, wall);
    });
    room.openings?.forEach((opening, i) => {
      const wall = walls.get(opening.wallId);
      if (!wall || wall.kind === 'railing') {
        ctx.addIssue({
          code: 'custom',
          path: ['openings', i, 'wallId'],
          message: 'Opening must reference a solid wall in the room',
        });
        return;
      }
      const length = Math.hypot(wall.b.x - wall.a.x, wall.b.y - wall.a.y);
      const full = room.wallHeight ?? 2.5;
      const height = wall.height ?? (wall.kind === 'half' ? full / 2 : full);
      if (
        opening.offset + opening.width > length + 1e-6 ||
        opening.sill + opening.height > height + 1e-6
      )
        ctx.addIssue({
          code: 'custom',
          path: ['openings', i],
          message: 'Opening extends beyond the wall',
        });
    });
    uniqueIds(room.fixtures ?? [], 'id de elemento arquitetônico', ctx, 'fixtures');
  });

export const FURNITURE_KINDS = [
  'furniture',
  'appliance',
  'bed',
  'box',
  'electronics',
  'fixture',
  'decor',
  'other',
] as const;

/**
 * Móvel como um volume (caixa envolvente). Medidas em metros; x,z é o centro na planta
 * (z corresponde ao y da planta); rotation em graus em torno do eixo vertical.
 */
export const FURNITURE_TRANSPORTS = ['none', 'truck', 'car'] as const;
export type FurnitureTransport = (typeof FURNITURE_TRANSPORTS)[number];

export function furnitureTransportOf(data: {
  transport?: unknown;
  goesInTruck?: unknown;
}): FurnitureTransport {
  if (data.transport === 'truck' || data.transport === 'car' || data.transport === 'none')
    return data.transport;
  return data.goesInTruck === true ? 'truck' : 'none';
}

export const furnitureSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    kind: z.enum(FURNITURE_KINDS),
    roomId: z.string().min(1).optional(),
    w: positive,
    d: positive,
    h: positive,
    x: finite,
    z: finite,
    rotation: finite,
    transport: z.enum(FURNITURE_TRANSPORTS).optional(),
    goesInTruck: z.boolean().optional(),
    modelId: z.string().min(1).optional(),
    materialId: z.string().min(1).optional(),
    materialOverrides: z.record(z.string().min(1), z.string().min(1)).optional(),
    weightKg: nonNegative.optional(),
    /** Altura da base acima do piso (m): ar-condicionado na parede, caixas sobre o guarda-roupa. */
    elevation: nonNegative.optional(),
    color: z.string().optional(),
    notes: z.string().optional(),
  })
  .transform(({ goesInTruck, transport, ...item }) => ({
    ...item,
    transport: furnitureTransportOf({ goesInTruck, transport }),
  }));

/** Material do piso como no appinterface (comprimento/largura em cm, espessura em mm…). */
export const materialSchema = z.looseObject({
  name: z.string().min(1),
  type: z.string().optional(),
  length: positive.optional(),
  width: positive.optional(),
  thickness: nonNegative.optional(),
  price: nonNegative.optional(),
  tone: z.string().optional(),
});

export const PLAN_SOURCES = ['appinterface-json', 'manual'] as const;

const uniqueIds = (list: { id: string }[], label: string, ctx: z.RefinementCtx, key: string) => {
  const seen = new Set<string>();
  list.forEach(({ id }, index) => {
    if (seen.has(id))
      ctx.addIssue({
        code: 'custom',
        path: [key, index, 'id'],
        message: label + ' repetido: ' + id,
      });
    seen.add(id);
  });
};

export const apartmentPlanSchema = z
  .object({
    version: z.literal(1),
    name: z.string().min(1),
    updatedAt: z.string().optional(),
    updatedBy: z.string().optional(),
    rooms: z.array(roomSchema).min(1),
    furniture: z.array(furnitureSchema),
    defaultBoxRoomId: z.string().min(1).optional(),
    // Normalize already-saved plans from the retired bundled template.
    source: z.preprocess(
      (value) => (value === 'template-high' ? 'appinterface-json' : value),
      z.enum(PLAN_SOURCES).optional(),
    ),
    measurementNote: z.string().optional(),
    /** Material de piso principal (guardado mesmo que o app ainda não use). */
    material: materialSchema.optional(),
    materials: z.array(materialSchema).optional(),
  })
  .superRefine((plan, ctx) => {
    uniqueIds(plan.rooms, 'id de cômodo', ctx, 'rooms');
    uniqueIds(plan.furniture, 'id de móvel', ctx, 'furniture');
    const rooms = new Set(plan.rooms.map((r) => r.id));
    plan.furniture.forEach((f, index) => {
      if (f.roomId !== undefined && !rooms.has(f.roomId))
        ctx.addIssue({
          code: 'custom',
          path: ['furniture', index, 'roomId'],
          message: 'cômodo inexistente: ' + f.roomId,
        });
    });
  });

export const furniturePoseSchema = z.object({
  x: finite,
  z: finite,
  rotation: finite,
  height: finite.optional(),
});

/** Projeto salvo/exportado pelo appinterface (Encaixe): src/defaultProject.json. */
export const appInterfaceProjectSchema = z.object({
  version: z.literal(1).optional(),
  name: z.string().min(1),
  updatedAt: z.string().optional(),
  template: z.string().optional(),
  measurementNote: z.string().optional(),
  rooms: z.array(roomSchema).min(1),
  material: materialSchema.optional(),
  furniturePoses: z.record(z.string(), furniturePoseSchema).optional(),
});

export type Point = z.infer<typeof pointSchema>;
export type Segment = z.infer<typeof segmentSchema>;
export type Wall = z.infer<typeof wallSchema>;
export type Opening = z.infer<typeof openingSchema>;
export type ArchitecturalFixture = z.infer<typeof architecturalFixtureSchema>;
export type RoomKind = (typeof ROOM_KINDS)[number];
export type Room = z.infer<typeof roomSchema>;
export type FurnitureKind = (typeof FURNITURE_KINDS)[number];
export type Furniture = z.infer<typeof furnitureSchema>;
export type FlooringMaterial = z.infer<typeof materialSchema>;
export type PlanSource = (typeof PLAN_SOURCES)[number];
export type ApartmentPlan = z.infer<typeof apartmentPlanSchema>;
export type FurniturePose = z.infer<typeof furniturePoseSchema>;
export type AppInterfaceProject = z.infer<typeof appInterfaceProjectSchema>;
