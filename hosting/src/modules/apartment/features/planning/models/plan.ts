import {
  furnitureWarnings,
  outlineOf,
  roomAt,
  type ApartmentPlan,
  type Furniture,
  type FurnitureWarning,
  type FurnitureTransport,
  type Room,
  type RoomKind,
} from '@nossa-mudanca/planner-core';

export type { ApartmentPlan, Furniture, FurnitureWarning, Room };

/** Avisos de posição agrupados por móvel. */
export type WarningsById = ReadonlyMap<string, readonly FurnitureWarning[]>;

export function warningsById(plan: ApartmentPlan): WarningsById {
  const map = new Map<string, FurnitureWarning[]>();
  for (const warning of furnitureWarnings(plan.rooms, plan.furniture)) {
    map.set(warning.furnitureId, [...(map.get(warning.furnitureId) ?? []), warning]);
  }
  return map;
}

/** Marca a alteração (quem e quando). */
export const touch = (plan: ApartmentPlan, now: string, userId: string | null): ApartmentPlan => ({
  ...plan,
  updatedAt: now,
  ...(userId ? { updatedBy: userId } : {}),
});

/** Contorno do cômodo como pontos (x, z) da planta. */
export const roomPoints = (room: Room): [number, number][] =>
  outlineOf(room).map((point) => [point.x, point.y]);

const ROOM_COLORS: Record<RoomKind, string> = {
  living: '#f3ecdf',
  bedroom: '#e9eef3',
  kitchen: '#eef0e4',
  bathroom: '#e4eef0',
  balcony: '#f0e9e2',
  hall: '#f1f0ec',
};

export const roomColor = (room: Room) => ROOM_COLORS[room.kind];

const FURNITURE_COLORS: Record<Furniture['kind'], string> = {
  furniture: '#c8a27a',
  appliance: '#b8c2c8',
  bed: '#a9b8d0',
  box: '#d8b878',
  electronics: '#7d8590',
  fixture: '#c9c9c0',
  decor: '#b9c9a8',
  other: '#c0b0a8',
};

export const furnitureColor = (furniture: Furniture) =>
  furniture.color ?? FURNITURE_COLORS[furniture.kind];

/** Graus em [0, 360). */
export const normalizeDegrees = (degrees: number) => ((degrees % 360) + 360) % 360;

/**
 * O planner-core gira no sentido anti-horário visto de cima (convenção do appinterface);
 * Plan2D e Scene3D giram no sentido horário. Converte nos dois sentidos.
 */
export const toViewRotation = (rotation: number) => normalizeDegrees(-rotation);

function replaceFurniture(
  plan: ApartmentPlan,
  id: string,
  update: (furniture: Furniture) => Furniture,
): ApartmentPlan {
  return {
    ...plan,
    furniture: plan.furniture.map((item) => (item.id === id ? update(item) : item)),
  };
}

const round = (value: number) => Math.round(value * 1000) / 1000;

/** Novo centro; o cômodo passa a ser o que contém o centro (mantém o anterior fora da planta). */
export function moveFurniture(plan: ApartmentPlan, id: string, x: number, z: number) {
  const roomId = roomAt(plan.rooms, { x, y: z })?.id;
  return replaceFurniture(plan, id, (item) => ({
    ...item,
    x: round(x),
    z: round(z),
    ...(roomId ? { roomId } : {}),
  }));
}

/** Recebe a rotação no sentido da visualização (Plan2D). */
export const rotateFurniture = (plan: ApartmentPlan, id: string, viewRotation: number) =>
  replaceFurniture(plan, id, (item) => ({ ...item, rotation: toViewRotation(viewRotation) }));

export interface FurnitureFields {
  name: string;
  /** Metros. */
  w: number;
  d: number;
  h: number;
  roomId: string | null;
  transport: FurnitureTransport;
  color?: string | undefined;
  modelId?: string | undefined;
  modelOwner?: string | undefined;
  materialId?: string | undefined;
  materialOverrides?: Record<string, string> | undefined;
}

export type Appearance = Pick<
  Furniture,
  'modelId' | 'modelOwner' | 'materialId' | 'materialOverrides'
>;

export const appearanceOf = (a: Appearance): Appearance => ({
  ...(a.modelId
    ? { modelId: a.modelId, ...(a.modelOwner ? { modelOwner: a.modelOwner } : {}) }
    : {}),
  ...(a.materialId ? { materialId: a.materialId } : {}),
  ...(a.modelId && a.materialOverrides && Object.keys(a.materialOverrides).length
    ? { materialOverrides: a.materialOverrides }
    : {}),
});

export function updateFurniture(plan: ApartmentPlan, id: string, fields: FurnitureFields) {
  return replaceFurniture(plan, id, (item) => {
    const {
      roomId: _previous,
      modelId: _model,
      modelOwner: _owner,
      materialId: _material,
      materialOverrides: _overrides,
      ...rest
    } = item;
    const roomChanged = fields.roomId !== (item.roomId ?? null);
    const room = roomChanged
      ? plan.rooms.find((candidate) => candidate.id === fields.roomId)
      : null;
    const center = room ? roomCenter(room) : null;
    return {
      ...rest,
      name: fields.name,
      w: fields.w,
      d: fields.d,
      h: fields.h,
      transport: fields.transport,
      ...(fields.color ? { color: fields.color } : {}),
      ...appearanceOf(fields),
      ...(fields.roomId ? { roomId: fields.roomId } : {}),
      // Trocar o cômodo leva o móvel para o centro dele.
      ...(center ? { x: center.x, z: center.z } : {}),
    };
  });
}

export function roomCenter(room: Room) {
  const points = outlineOf(room);
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return {
    x: round((Math.min(...xs) + Math.max(...xs)) / 2),
    z: round((Math.min(...ys) + Math.max(...ys)) / 2),
  };
}

export function nextFurnitureId(plan: ApartmentPlan, now: number = Date.now()) {
  const ids = new Set(plan.furniture.map((item) => item.id));
  let id = 'movel-' + now.toString(36);
  for (let suffix = 2; ids.has(id); suffix++)
    id = 'movel-' + now.toString(36) + '-' + String(suffix);
  return id;
}

/** Novo móvel no centro do cômodo escolhido (ou da planta). */
export function addFurniture(plan: ApartmentPlan, id: string, fields: FurnitureFields) {
  const room = plan.rooms.find((candidate) => candidate.id === fields.roomId) ?? plan.rooms[0];
  const center = room ? roomCenter(room) : { x: 0, z: 0 };
  const furniture: Furniture = {
    id,
    name: fields.name,
    kind: 'furniture',
    w: fields.w,
    d: fields.d,
    h: fields.h,
    x: center.x,
    z: center.z,
    rotation: 0,
    transport: fields.transport,
    ...appearanceOf(fields),
    ...(fields.roomId ? { roomId: fields.roomId } : {}),
  };
  return { ...plan, furniture: [...plan.furniture, furniture] };
}

export const removeFurniture = (plan: ApartmentPlan, id: string): ApartmentPlan => ({
  ...plan,
  furniture: plan.furniture.filter((item) => item.id !== id),
});

export interface RoomGroup {
  room: Room | null;
  furniture: Furniture[];
}

/** Móveis por cômodo, na ordem dos cômodos; os sem cômodo ficam no fim. */
export function furnitureByRoom(plan: ApartmentPlan): RoomGroup[] {
  const groups: RoomGroup[] = plan.rooms.map((room) => ({
    room,
    furniture: plan.furniture.filter((item) => item.roomId === room.id),
  }));
  const known = new Set(plan.rooms.map((room) => room.id));
  const loose = plan.furniture.filter((item) => !item.roomId || !known.has(item.roomId));
  return [...groups, { room: null, furniture: loose }].filter((group) => group.furniture.length);
}

/** Metros → centímetros (1 casa decimal) para exibir/editar. */
export const toCm = (meters: number) => Math.round(meters * 1000) / 10;

export interface FurnitureDraft {
  name: string;
  w: string;
  d: string;
  h: string;
  roomId: string;
  transport: FurnitureTransport;
  color?: string | undefined;
  modelId?: string | undefined;
  modelOwner?: string | undefined;
  materialId?: string | undefined;
  materialOverrides?: Record<string, string> | undefined;
}

export const draftOf = (furniture: Furniture): FurnitureDraft => ({
  name: furniture.name,
  w: String(toCm(furniture.w)),
  d: String(toCm(furniture.d)),
  h: String(toCm(furniture.h)),
  roomId: furniture.roomId ?? '',
  transport: furniture.transport,
  ...appearanceOf(furniture),
});

export const emptyDraft = (roomId: string): FurnitureDraft => ({
  name: '',
  w: '',
  d: '',
  h: '',
  roomId,
  transport: 'truck',
});

export type DraftError = 'name' | 'dimensions';

const parseCm = (value: string) => {
  const number = Number(value.replace(',', '.').trim());
  return value.trim() && Number.isFinite(number) && number > 0 ? number / 100 : null;
};

export function parseDraft(
  draft: FurnitureDraft,
): { ok: true; value: FurnitureFields } | { ok: false; error: DraftError } {
  const name = draft.name.trim();
  if (!name) return { ok: false, error: 'name' };
  const w = parseCm(draft.w);
  const d = parseCm(draft.d);
  const h = parseCm(draft.h);
  if (w === null || d === null || h === null) return { ok: false, error: 'dimensions' };
  return {
    ok: true,
    value: {
      name,
      w,
      d,
      h,
      roomId: draft.roomId || null,
      transport: draft.transport,
      ...appearanceOf(draft),
    },
  };
}

/** Remove campos `undefined` (o Firestore não os aceita) mantendo o formato JSON. */
export const toJsonPlan = (plan: ApartmentPlan): ApartmentPlan =>
  JSON.parse(JSON.stringify(plan)) as ApartmentPlan;

export const exportFileName = (plan: ApartmentPlan) =>
  (plan.name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase() || 'apartamento') + '.json';
