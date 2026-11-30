import { z } from 'zod';
import { apartmentPlanSchema, formatIssues, materialSchema, roomSchema, type ApartmentPlan, type PlanSource } from '../../packages/planner-core/src/index.js';
import { furnitureFromCatalog, type FurnitureCatalogEntry } from './privateCatalog.js';

const finite = z.number();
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
export type FurniturePose = z.infer<typeof furniturePoseSchema>;
type AppInterfaceProject = z.infer<typeof appInterfaceProjectSchema>;
type ImportResult = { ok: true; plan: ApartmentPlan; warnings: string[] } | { ok: false; errors: string[] };

export interface AppInterfaceImportOptions {
  /** Catálogo opcional fornecido pelo chamador; nenhum móvel é embutido. */
  catalog?: readonly FurnitureCatalogEntry[];
  source?: PlanSource;
  name?: string;
}

/** Converte um projeto já validado do appinterface para ApartmentPlan. */
export function convertAppInterfaceProject(
  project: AppInterfaceProject,
  options: AppInterfaceImportOptions = {},
): { plan: ApartmentPlan; warnings: string[] } {
  const catalog = options.catalog ?? [];
  const poses = project.furniturePoses ?? {};
  const furniture = furnitureFromCatalog(project.rooms, catalog, poses);
  const known = new Set(catalog.map((e) => e.id));
  const placed = new Set(furniture.map((f) => f.id));
  const warnings = Object.keys(poses)
    .filter((id) => !placed.has(id))
    .map((id) =>
      known.has(id)
        ? 'Pose ignorada: o cômodo de ' + id + ' não existe nesta planta.'
        : 'Pose ignorada: móvel desconhecido ' + id + '.',
    );
  if (catalog.length && !furniture.length)
    warnings.push('Nenhum móvel conhecido para estes cômodos.');
  const plan: ApartmentPlan = {
    version: 1,
    name: options.name ?? project.name,
    rooms: project.rooms,
    furniture,
    source: options.source ?? 'appinterface-json',
  };
  if (project.updatedAt !== undefined) plan.updatedAt = project.updatedAt;
  if (project.measurementNote !== undefined) plan.measurementNote = project.measurementNote;
  if (project.material) plan.material = project.material;
  return { plan, warnings };
}

/** Valida e converte o JSON de projeto do appinterface (Project com rooms e furniturePoses). */
export function importAppInterfaceProject(
  input: unknown,
  options: AppInterfaceImportOptions = {},
): ImportResult {
  const parsed = appInterfaceProjectSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: formatIssues(parsed.error) };
  const { plan, warnings } = convertAppInterfaceProject(parsed.data, options);
  const checked = apartmentPlanSchema.safeParse(plan);
  return checked.success
    ? { ok: true, plan: checked.data, warnings }
    : { ok: false, errors: formatIssues(checked.error) };
}
