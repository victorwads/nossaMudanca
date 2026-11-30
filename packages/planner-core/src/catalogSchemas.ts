import { z } from 'zod';

const label = z.string().min(1);
const unit = z.number().min(0).max(1);
const assetPath = z
  .string()
  .refine(
    (path) =>
      path.startsWith('catalog/') &&
      path.split('/').every((segment) => segment && segment !== '.' && segment !== '..'),
  );
const dims = z.object({
  w: z.number().positive(),
  d: z.number().positive(),
  h: z.number().positive(),
});
const metadata = { name: label, nameEn: label.optional(), thumbnail: assetPath.optional() };

/** Firestore material metadata (document ID is not part of the payload). */
export const catalogMaterialSchema = z.object({
  ...metadata,
  type: z.literal('pbr'),
  category: z.enum(['glass', 'wood', 'fabric', 'metal', 'other']),
  color: label,
  roughness: unit,
  metalness: unit,
  transmission: unit.optional(),
  ior: z.number().positive().optional(),
  sheen: unit.optional(),
  clearcoat: unit.optional(),
  maps: z
    .object({
      map: assetPath.optional(),
      normalMap: assetPath.optional(),
      roughnessMap: assetPath.optional(),
    })
    .optional(),
});

const modelMetadata = {
  ...metadata,
  kind: label,
  defaultDims: dims,
  materialSlots: z.array(z.object({ slot: label, defaultMaterialId: label })).readonly(),
};

/** Firestore model metadata; a model has exactly one representation. */
export const catalogModelSchema = z.union([
  z.object({
    ...modelMetadata,
    file: assetPath.refine((path) => path.endsWith('.glb')),
    parts: z.never().optional(),
  }),
  z.object({
    ...modelMetadata,
    file: z.never().optional(),
    parts: z
      .array(
        z.object({
          center: z.tuple([z.number(), z.number(), z.number()]).readonly(),
          size: z.object({ width: dims.shape.w, height: dims.shape.h, depth: dims.shape.d }),
          slot: label,
          radius: z.number().nonnegative().optional(),
        }),
      )
      .readonly(),
  }),
]);
