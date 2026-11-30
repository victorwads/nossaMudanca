import { getMaterial } from '@nossa-mudanca/materials';
import { z } from 'zod';

export const modelKeySchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{1,128}$/)
  .describe('Model document ID.');
export const modelOwnerSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[^/:]+$/)
  .describe('Owner UID for a personal model, or default for a standard model.');
export function modelSlug(name: string) {
  const slug = name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug.length <= 128 && slug ? slug : null;
}
export const registeredMaterialIdSchema = z
  .string()
  .refine((value) => !!getMaterial(value), 'Unknown material ID.')
  .describe('Material ID from list_materials.');
const color = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i)
  .describe('Hex RGB color, only for tintable materials.');
const label = z.string().trim().min(1).max(128);
const length = z.number().positive().max(100);
const position = z.number().min(-100).max(100);
const materialSlot = z
  .union([
    z.object({ slot: label, materialId: registeredMaterialIdSchema, color: color.optional() }),
    z
      .object({
        slot: label,
        defaultMaterialId: registeredMaterialIdSchema,
        color: color.optional(),
      })
      .transform(({ slot, defaultMaterialId, color }) => ({
        slot,
        materialId: defaultMaterialId,
        ...(color ? { color } : {}),
      })),
  ])
  .refine(
    ({ materialId, color }) => !color || getMaterial(materialId)?.type === 'tintable',
    'Only tintable materials accept a color.',
  );
const keys = {
  name: label.describe('Display name.'),
  nameEn: label.optional().describe('Optional English display name.'),
  kind: label.default('furniture').describe('Model category.'),
  defaultDims: z
    .object({ w: length, d: length, h: length })
    .describe('Default width, depth and height in meters.'),
  materialSlots: z
    .array(materialSlot)
    .min(1)
    .max(256)
    .describe('Material assignments by part slot or GLB material name.'),
};
const file = z
  .string()
  .max(512)
  .regex(/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.glb$/i)
  .describe('GLB file path relative to your users/{uid}/models Storage directory.');
const parts = z
  .array(
    z.object({
      center: z
        .tuple([position, position, position])
        .readonly()
        .describe('Part center in [x, y, z] coordinates, Y is up.'),
      size: z.object({ width: length, height: length, depth: length }),
      slot: label.describe('A slot declared in materialSlots.'),
      radius: z.number().min(0).max(20).optional().describe('Optional rounded edge radius.'),
    }),
  )
  .min(1)
  .max(4000)
  .readonly()
  .describe('Procedural box parts, rescaled to the furniture dimensions when rendered.');
export const personalModelSchema = z
  .union([
    z.object({ ...keys, file, parts: z.never().optional() }),
    z.object({ ...keys, parts, file: z.never().optional() }),
  ])
  .superRefine((model, ctx) => {
    if (!modelSlug(model.name))
      ctx.addIssue({
        code: 'custom',
        path: ['name'],
        message: 'Name must produce a non-empty model ID.',
      });
    const slots = new Set(model.materialSlots.map(({ slot }) => slot));
    if (slots.size !== model.materialSlots.length)
      ctx.addIssue({
        code: 'custom',
        path: ['materialSlots'],
        message: 'Material slots must be unique.',
      });
    model.parts?.forEach(({ slot }, i) => {
      if (!slots.has(slot))
        ctx.addIssue({
          code: 'custom',
          path: ['parts', i, 'slot'],
          message: 'Unknown material slot.',
        });
    });
  });
export type PersonalModel = z.output<typeof personalModelSchema>;
export type RegisteredModel = PersonalModel & { id: string; modelOwner?: string };
export interface ModelReference {
  modelId?: string | undefined;
  modelOwner?: string | undefined;
}
export function normalizeModelReference({ modelId, modelOwner }: ModelReference): ModelReference {
  if (!modelId) return {};
  const legacy = /^([^/:]+):([A-Za-z0-9_-]{1,128})$/.exec(modelId);
  if (!modelOwner && legacy?.[1] && legacy[2]) return { modelId: legacy[2], modelOwner: legacy[1] };
  return { modelId, ...(modelOwner && modelOwner !== 'default' ? { modelOwner } : {}) };
}
export function userModelsPath(uid: string) {
  return `users/${uid}/models`;
}
export const personalModelEntry = (
  uid: string,
  key: string,
  model: PersonalModel,
): RegisteredModel => ({ ...model, id: key, modelOwner: uid });
export const BOX_MODEL_ID = 'cardboard-box';
export const boxModel = {
  id: BOX_MODEL_ID,
  name: 'Caixa',
  nameEn: 'Box',
  kind: 'box',
  defaultDims: { w: 0.5, d: 0.4, h: 0.35 },
  materialSlots: [
    { slot: 'body', materialId: 'cardboard' },
    { slot: 'tape', materialId: 'packing-tape' },
  ],
  parts: [
    { slot: 'body', center: [0, 0.5, 0], size: { width: 1, height: 1, depth: 1 }, radius: 0.012 },
    { slot: 'tape', center: [0, 1.001, 0], size: { width: 0.14, height: 0.003, depth: 1.003 } },
    ...([-1, 1] as const).map((sign) => ({
      slot: 'tape',
      center: [0, 0.94, sign * 0.501] as const,
      size: { width: 0.14, height: 0.12, depth: 0.003 },
    })),
  ],
} satisfies RegisteredModel;
export const standardModels: readonly RegisteredModel[] = [boxModel];
