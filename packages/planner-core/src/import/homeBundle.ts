import { z } from 'zod';
import { BOX_MODEL_ID, modelKeySchema, modelSlug, moveModelSchema } from '../moveModels.js';
import { apartmentPlanSchema, furnitureSchema, type ApartmentPlan } from '../schemas.js';
import {
  validateWith,
  encodeModelDefinition,
  encodePlan,
  FILE_VERSION,
  fileHeader,
  MODEL_FORMAT,
  PLAN_FORMAT,
  portableFurnitureSchema,
  portableModelDefinitionSchema,
  portableModelFields,
  portablePlanSchema,
} from './portable.js';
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

const portableModelBody = {
  ...portableModelFields,
  id: modelKeySchema.optional(),
  glbBase64: asset.optional(),
};
const decodeModel = z
  .object({ id: modelKeySchema.optional(), glbBase64: asset.optional() })
  .and(portableModelDefinitionSchema)
  .transform(validateWith(homeBundleModelSchema));
const bundleModel = z.strictObject(portableModelBody).transform(validateWith(decodeModel));
export const modelFileSchema = z
  .strictObject({ format: z.literal(MODEL_FORMAT), ...fileHeader, ...portableModelBody })
  .transform(validateWith(decodeModel));
export const homeFileSchema = z
  .strictObject({
    format: z.literal(HOME_BUNDLE_FORMAT),
    ...fileHeader,
    plan: portablePlanSchema,
    models: z.array(bundleModel).default([]),
  })
  .transform(({ format, plan, models }) => ({ format, version: HOME_BUNDLE_VERSION, plan, models }))
  .transform(validateWith(homeBundleSchema));
function encodeBundleModel(model: HomeBundleModel) {
  const { id, glbBase64, ...definition } = homeBundleModelSchema.parse(model);
  return { id, ...encodeModelDefinition(definition), glbBase64 };
}
export function createModelFile(model: HomeBundleModel) {
  return {
    format: MODEL_FORMAT,
    version: FILE_VERSION,
    units: 'meters' as const,
    ...encodeBundleModel(model),
  };
}
/** Public exchange files exclude provenance, audit metadata and retired floor-layout settings. */
export function createHomeFile(plan: ApartmentPlan, models: readonly HomeBundleModel[]) {
  const file = {
    format: HOME_BUNDLE_FORMAT,
    version: FILE_VERSION,
    units: 'meters' as const,
    plan: encodePlan(plan),
    models: models.map(encodeBundleModel),
  };
  homeFileSchema.parse(file);
  return file;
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
    return value.every(
      (item: unknown) =>
        portableFurnitureSchema.safeParse(item).success || furnitureSchema.safeParse(item).success,
    )
      ? { kind: 'ignored' }
      : { kind: 'unknown' }; // furniture.json is a reference list only.
  }
  if (typeof value !== 'object' || value === null) return { kind: 'unknown' };
  if ('format' in value && value.format === MODEL_FORMAT) {
    const result = modelFileSchema.safeParse(value);
    return result.success
      ? { kind: 'model', model: result.data }
      : { kind: 'invalid', errors: formatIssues(result.error) };
  }
  if ('format' in value && value.format === PLAN_FORMAT) {
    const result = importApartmentJson(value);
    return result.ok
      ? { kind: 'plan', plan: result.plan, warnings: result.warnings }
      : { kind: 'invalid', errors: result.errors };
  }
  if ('format' in value || ('plan' in value && 'models' in value)) {
    if (!('format' in value) || value.format !== HOME_BUNDLE_FORMAT)
      return {
        kind: 'invalid',
        errors: ['format: Expected nossa-mudanca/home, nossa-mudanca/plan or nossa-mudanca/model.'],
      };
    if (!('version' in value) || (value.version !== 1 && value.version !== FILE_VERSION))
      return { kind: 'invalid', errors: ['version: Supported home package versions are 1 and 2.'] };
    const result = (value.version === FILE_VERSION ? homeFileSchema : homeBundleSchema).safeParse(
      value,
    );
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
