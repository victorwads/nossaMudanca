import { z } from 'zod';
import { BOX_MODEL_ID, modelKeySchema, modelSlug, moveModelSchema } from '../moveModels.js';
import { apartmentPlanSchema, furnitureSchema, type ApartmentPlan } from '../schemas.js';
import { formatIssues, importApartmentJson } from './importers.js';

export const HOME_BUNDLE_FORMAT = 'nossa-mudanca/home';
export const HOME_BUNDLE_VERSION = 1;

export const MAX_HOME_MODEL_BYTES = 50 * 1024 * 1024;
const asset = z
  .base64()
  .min(4)
  .max(Math.ceil(MAX_HOME_MODEL_BYTES / 3) * 4);

// A stored model may have been renamed since creation. Preserve its document ID when supplied.
export const homeBundleModelSchema = z
  .object({ id: modelKeySchema.optional(), glbBase64: asset.optional() })
  .and(moveModelSchema)
  .transform(({ id, ...model }) => ({ ...model, id: id ?? modelSlug(model.name)! }))
  .refine(({ id }) => id !== BOX_MODEL_ID, { path: ['id'], message: 'Reserved model ID.' })
  .refine(({ file, glbBase64 }) => !glbBase64 || !!file, {
    path: ['glbBase64'],
    message: 'Only GLB models can include a file.',
  });

export const homeBundleSchema = z
  .object({
    format: z.literal(HOME_BUNDLE_FORMAT),
    version: z.literal(HOME_BUNDLE_VERSION),
    plan: apartmentPlanSchema,
    models: z.array(homeBundleModelSchema),
  })
  .superRefine(({ models }, ctx) => {
    const ids = new Set<string>();
    models.forEach(({ id }, index) => {
      if (ids.has(id))
        ctx.addIssue({
          code: 'custom',
          path: ['models', index, 'id'],
          message: `Duplicate model ID: ${id}`,
        });
      ids.add(id);
    });
  });

export type HomeBundle = z.output<typeof homeBundleSchema>;
export type HomeBundleModel = z.output<typeof homeBundleModelSchema>;

export function createHomeBundle(
  plan: ApartmentPlan,
  models: readonly HomeBundleModel[],
): HomeBundle {
  return homeBundleSchema.parse({
    format: HOME_BUNDLE_FORMAT,
    version: HOME_BUNDLE_VERSION,
    plan,
    models,
  });
}

export type HomeImportDocument =
  | { kind: 'bundle'; bundle: HomeBundle }
  | { kind: 'plan'; plan: ApartmentPlan; warnings: string[] }
  | { kind: 'model'; model: HomeBundleModel }
  | { kind: 'ignored' };

export type HomeImportDetection =
  HomeImportDocument | { kind: 'invalid'; errors: string[] } | { kind: 'unknown' };

/** Detect by JSON shape, not by filename. A recognized but invalid file never falls back. */
export function detectHomeImport(value: unknown): HomeImportDetection {
  if (Array.isArray(value)) {
    return value.every((item: unknown) => furnitureSchema.safeParse(item).success)
      ? { kind: 'ignored' }
      : { kind: 'unknown' }; // furniture.json is a reference list only.
  }
  if (typeof value !== 'object' || value === null) return { kind: 'unknown' };
  if ('format' in value || ('plan' in value && 'models' in value)) {
    const result = homeBundleSchema.safeParse(value);
    return result.success
      ? { kind: 'bundle', bundle: result.data }
      : { kind: 'invalid', errors: formatIssues(result.error) };
  }
  if ('rooms' in value || 'furniture' in value) {
    const result = importApartmentJson(value);
    return result.ok
      ? { kind: 'plan', plan: result.plan, warnings: result.warnings }
      : { kind: 'invalid', errors: result.errors };
  }
  if ('materialSlots' in value || 'defaultDims' in value || 'parts' in value || 'file' in value) {
    const result = homeBundleModelSchema.safeParse(value);
    return result.success
      ? { kind: 'model', model: result.data }
      : { kind: 'invalid', errors: formatIssues(result.error) };
  }
  return { kind: 'unknown' };
}

export type ImportFile = { name: string; document: HomeImportDocument };
export type HomeImportBatch = {
  plan: ApartmentPlan | null;
  models: HomeBundleModel[];
  warnings: string[];
  ignored: number;
  conflicts: { kind: 'plan' | 'model'; files: [string, string]; id?: string }[];
};

function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
    const entries = Object.entries(item as Record<string, unknown>);
    return Object.fromEntries(entries.sort(([a], [b]) => a.localeCompare(b)));
  });
}

/** Both exporter layouts can coexist in one folder. Collapse exact duplicates, reject ambiguity. */
export function collectHomeImport(files: readonly ImportFile[]): HomeImportBatch {
  const batch: HomeImportBatch = {
    plan: null,
    models: [],
    warnings: [],
    ignored: 0,
    conflicts: [],
  };
  let planName = '';
  const models = new Map<string, { model: HomeBundleModel; name: string }>();
  for (const { name, document } of files) {
    if (document.kind === 'ignored') {
      batch.ignored++;
      continue;
    }
    const plan =
      document.kind === 'bundle'
        ? document.bundle.plan
        : document.kind === 'plan'
          ? document.plan
          : null;
    if (plan) {
      if (!batch.plan) {
        batch.plan = plan;
        planName = name;
      } else if (canonical(plan) !== canonical(batch.plan))
        batch.conflicts.push({ kind: 'plan', files: [planName, name] });
    }
    if (document.kind === 'plan') batch.warnings.push(...document.warnings);
    const incoming =
      document.kind === 'bundle'
        ? document.bundle.models
        : document.kind === 'model'
          ? [document.model]
          : [];
    for (const model of incoming) {
      const earlier = models.get(model.id);
      if (!earlier) models.set(model.id, { model, name });
      else if (canonical(earlier.model) !== canonical(model))
        batch.conflicts.push({ kind: 'model', files: [earlier.name, name], id: model.id });
    }
  }
  batch.models = Array.from(models.values(), ({ model }) => model);
  return batch;
}

/** Never save a plan before its models have been written. */
export async function applyHomeImport(
  batch: Pick<HomeImportBatch, 'models' | 'plan'>,
  operations: {
    saveModels: (models: HomeBundleModel[]) => Promise<void>;
    savePlan: (plan: ApartmentPlan) => Promise<void>;
  },
) {
  if (batch.models.length) await operations.saveModels(batch.models);
  if (batch.plan) await operations.savePlan(batch.plan);
}
