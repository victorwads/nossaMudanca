import type { z } from 'zod';
import { planFileSchema } from './portable.js';
import { apartmentPlanSchema, type ApartmentPlan } from '../schemas.js';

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
  const schema =
    input && typeof input === 'object' && 'format' in input ? planFileSchema : apartmentPlanSchema;
  const parsed = schema.safeParse(input);
  return parsed.success
    ? { ok: true, plan: parsed.data, warnings: [] }
    : { ok: false, errors: formatIssues(parsed.error) };
}

/** Lê apenas o formato de planta versionado do Nossa Mudança. */
export function importApartmentJson(input: unknown): ImportResult {
  if (typeof input !== 'string') return parseApartmentPlan(input);
  try {
    return parseApartmentPlan(JSON.parse(input) as unknown);
  } catch {
    return { ok: false, errors: ['JSON inválido.'] };
  }
}
