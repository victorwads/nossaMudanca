import { DEFAULT_OPENAI_MODEL } from './openAiDeviceStorage';

/** Chat models the app can use (vision and tools): the GPT-6 Luna, Terra, Sol and Astra lines. */
const FAMILY = /^gpt-(\d+(?:\.\d+)?)-(luna|terra|sol|astra)$/;
const FAMILY_ORDER = ['luna', 'terra', 'sol', 'astra'] as const;

/** Small fallback list for when the model list of the API is not available. */
export const CURATED_OPENAI_MODELS = [DEFAULT_OPENAI_MODEL, 'gpt-6-sol'] as const;

const version = (id: string) => (FAMILY.exec(id)?.[1] ?? '0').split('.').map(Number);
const compareVersions = (a: string, b: string) => {
  const left = version(a);
  const right = version(b);
  for (let i = 0; i < Math.max(left.length, right.length); i += 1) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0);
    if (difference) return difference;
  }
  return 0;
};

/** Models worth offering: no snapshots, domain variants or other kinds, newest first per line. */
const familyRank = (id: string) =>
  FAMILY_ORDER.findIndex((family) => family === FAMILY.exec(id)?.[2]);

export function selectableOpenAiModels(ids: readonly string[]): string[] {
  return [...new Set(ids)]
    .filter((id) => FAMILY.test(id))
    .sort((a, b) => familyRank(a) - familyRank(b) || compareVersions(b, a));
}

/** The newest Luna in the list (gpt-6.1-luna beats gpt-6-luna), or null when there is none. */
export function latestLuna(ids: readonly string[]): string | null {
  return selectableOpenAiModels(ids).find((id) => FAMILY.exec(id)?.[2] === 'luna') ?? null;
}

/** Options for the picker: the API list when known, the curated list otherwise, plus the current choice. */
export function openAiModelOptions(ids: readonly string[] | null, current: string): string[] {
  const list = ids ? selectableOpenAiModels(ids) : [];
  const base = list.length ? list : [...CURATED_OPENAI_MODELS];
  return base.includes(current) ? base : [current, ...base];
}

export async function fetchOpenAiModelIds(apiKey: string, signal?: AbortSignal): Promise<string[]> {
  const response = await fetch('https://api.openai.com/v1/models', {
    headers: { Authorization: ['Bearer', apiKey].join(' ') },
    redirect: 'error',
    cache: 'no-store',
    ...(signal ? { signal } : {}),
  });
  if (!response.ok) throw new Error(`OpenAI model list failed (${response.status})`);
  const body = (await response.json()) as { data?: { id?: unknown }[] } | null;
  return (body?.data ?? []).flatMap((model) => (typeof model.id === 'string' ? [model.id] : []));
}

const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const cacheKey = (uid: string) => `nossaMudanca.ai.openai.models.v1:${uid}`;

/** Model IDs are not secret; the list is cached per account on this device only. */
export function readOpenAiModelCache(uid: string | null, now = Date.now()) {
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

export function writeOpenAiModelCache(uid: string, ids: readonly string[], now = Date.now()) {
  try {
    window.localStorage.setItem(
      cacheKey(uid),
      JSON.stringify({ ids: selectableOpenAiModels(ids), at: now }),
    );
  } catch {
    /* The list is only an optimisation. */
  }
}
