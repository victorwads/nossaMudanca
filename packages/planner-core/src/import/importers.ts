import type { z } from 'zod';
import { APPINTERFACE_FURNITURE_CATALOG } from '../data/appinterfaceHigh.js';
import {
  apartmentPlanSchema,
  appInterfaceProjectSchema,
  type ApartmentPlan,
  type AppInterfaceProject,
  type PlanSource,
} from '../schemas.js';
import { furnitureFromCatalog, type FurnitureCatalogEntry } from './catalog.js';

export type ImportResult =
  { ok: true; plan: ApartmentPlan; warnings: string[] } | { ok: false; errors: string[] };

const pathOf = (path: readonly PropertyKey[]) =>
  path.reduce<string>(
    (s, p) =>
      typeof p === 'number' ? s + '[' + String(p) + ']' : s ? s + '.' + String(p) : String(p),
    '',
  ) || '(raiz)';

/** Erros do zod como linhas legíveis: "rooms[2].width: …". */
export const formatIssues = (error: z.ZodError): string[] =>
  error.issues.map((issue) => pathOf(issue.path) + ': ' + issue.message);

/** Valida um ApartmentPlan (por exemplo um JSON enviado pelo usuário). */
export function parseApartmentPlan(input: unknown): ImportResult {
  const parsed = apartmentPlanSchema.safeParse(input);
  return parsed.success
    ? { ok: true, plan: parsed.data, warnings: [] }
    : { ok: false, errors: formatIssues(parsed.error) };
}

export interface AppInterfaceImportOptions {
  /** Móveis conhecidos (padrão: catálogo extraído do appinterface). */
  catalog?: readonly FurnitureCatalogEntry[];
  source?: PlanSource;
  name?: string;
}

/** Converte um projeto já validado do appinterface para ApartmentPlan. */
export function convertAppInterfaceProject(
  project: AppInterfaceProject,
  options: AppInterfaceImportOptions = {},
): { plan: ApartmentPlan; warnings: string[] } {
  const catalog = options.catalog ?? APPINTERFACE_FURNITURE_CATALOG;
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
  if (!furniture.length) warnings.push('Nenhum móvel conhecido para estes cômodos.');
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

/**
 * Importa um JSON desconhecido: ApartmentPlan (tem `furniture`) ou projeto do appinterface
 * (tem `rooms` sem `furniture`). Nunca lança; devolve erros legíveis.
 */
export function importApartmentJson(
  input: unknown,
  options: AppInterfaceImportOptions = {},
): ImportResult {
  let value = input;
  if (typeof value === 'string')
    try {
      value = JSON.parse(value) as unknown;
    } catch (error) {
      return {
        ok: false,
        errors: ['JSON inválido: ' + (error instanceof Error ? error.message : String(error))],
      };
    }
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return { ok: false, errors: ['(raiz): esperado um objeto JSON com rooms'] };
  if ('furniture' in value) return parseApartmentPlan(value);
  if ('rooms' in value) return importAppInterfaceProject(value, options);
  return {
    ok: false,
    errors: [
      '(raiz): formato desconhecido; esperado ApartmentPlan (rooms + furniture) ou projeto do appinterface (rooms + furniturePoses)',
    ],
  };
}
