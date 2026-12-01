import { DEFAULT_ANTHROPIC_MODEL } from './anthropicConfig';
import { anthropicRequest } from './anthropicApi';

/** claude-haiku-5-5 style aliases; dated snapshots and other kinds are left out. */
const FAMILY = /^claude-(haiku|sonnet|opus|fable)-(\d+)(?:-(\d{1,2}))?$/;
const FAMILY_ORDER = ['haiku', 'sonnet', 'opus', 'fable'] as const;

/** Small fallback list for when the model list of the API is not available. */
export const CURATED_ANTHROPIC_MODELS = [DEFAULT_ANTHROPIC_MODEL, 'claude-sonnet-5-5'] as const;

const parts = (id: string) => {
  const match = FAMILY.exec(id);
  return [Number(match?.[2] ?? 0), Number(match?.[3] ?? 0)] as const;
};
const rank = (id: string) => FAMILY_ORDER.findIndex((family) => family === FAMILY.exec(id)?.[1]);
const newer = (a: string, b: string) => {
  const [majorA, minorA] = parts(a);
  const [majorB, minorB] = parts(b);
  return majorB - majorA || minorB - minorA;
};

export function selectableAnthropicModels(ids: readonly string[]): string[] {
  return [...new Set(ids)]
    .filter((id) => FAMILY.test(id))
    .sort((a, b) => rank(a) - rank(b) || newer(a, b));
}

/** The newest Haiku in the list (claude-haiku-5-5 beats claude-haiku-4-5), or null. */
export function latestHaiku(ids: readonly string[]): string | null {
  return selectableAnthropicModels(ids).find((id) => FAMILY.exec(id)?.[1] === 'haiku') ?? null;
}

export function anthropicModelOptions(ids: readonly string[] | null, current: string): string[] {
  const list = ids ? selectableAnthropicModels(ids) : [];
  const base = list.length ? list : [...CURATED_ANTHROPIC_MODELS];
  return base.includes(current) ? base : [current, ...base];
}

export async function fetchAnthropicModelIds(apiKey: string, signal?: AbortSignal) {
  const body = (await anthropicRequest(apiKey, '/models?limit=1000', {
    method: 'GET',
    timeoutMs: 15_000,
    ...(signal ? { signal } : {}),
  })) as { data?: { id?: unknown }[] } | null;
  return (body?.data ?? []).flatMap((model) => (typeof model.id === 'string' ? [model.id] : []));
}

const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const cacheKey = (uid: string) => `nossaMudanca.ai.anthropic.models.v1:${uid}`;

/** Model IDs are not secret; the list is cached per account on this device only. */
export function readAnthropicModelCache(uid: string | null, now = Date.now()) {
  if (!uid) return null;
  try {
    const cached = JSON.parse(window.localStorage.getItem(cacheKey(uid)) ?? 'null') as {
      ids?: unknown;
      at?: unknown;
    } | null;
    if (!cached || !Array.isArray(cached.ids) || typeof cached.at !== 'number') return null;
    const ids = cached.ids.filter((id): id is string => typeof id === 'string');
    return { ids, fresh: now - cached.at < CACHE_TTL_MS };
  } catch {
    return null;
  }
}

export function writeAnthropicModelCache(uid: string, ids: readonly string[], now = Date.now()) {
  try {
    window.localStorage.setItem(
      cacheKey(uid),
      JSON.stringify({ ids: selectableAnthropicModels(ids), at: now }),
    );
  } catch {
    /* The list is only an optimisation. */
  }
}
