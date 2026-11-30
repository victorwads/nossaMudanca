import type { Firestore } from 'firebase-admin/firestore';
import { defineDescribePhotoFlow } from './flows/describe-photo.js';
import { createAi } from './genkit.js';
import { normalizePreference, PREFERENCE_FIELD, type AiPreference, type AiTask } from './providers.js';
import { readAiKeys, type AiKeys } from './secrets.js';
import { recordUsage } from './usage.js';

/** Lê users/{uid}.ai.<visionProvider|audioProvider|textProvider>; ausente = 'auto'. */
export async function loadUserPreference(db: Firestore, uid: string, task: AiTask): Promise<AiPreference> {
  const snap = await db.collection('users').doc(uid).get();
  const ai = snap.get('ai') as Record<string, unknown> | undefined;
  if (ai && ai.enabled === false) return 'auto';
  return normalizePreference(ai?.[PREFERENCE_FIELD[task]]);
}

/** Instância do Genkit + flows, ligada ao Firestore do Admin SDK. */
export function createAiRuntime(db: Firestore, keys: AiKeys = readAiKeys()) {
  const { ai, available } = createAi(keys);
  const deps = {
    available,
    loadPreference: (uid: string, task: AiTask) => loadUserPreference(db, uid, task),
    recordUsage: (uid: string, usage: Parameters<typeof recordUsage>[2]) => recordUsage(db, uid, usage),
  };
  return { ai, available, flows: { describePhoto: defineDescribePhotoFlow(ai, deps) } };
}

export type AiRuntime = ReturnType<typeof createAiRuntime>;

let runtime: AiRuntime | undefined;

/**
 * Runtime preguiçoso para usar DENTRO de uma função já existente (ex.: uma ferramenta da `mcp`).
 * As chaves são lidas na primeira chamada (em runtime), nunca no carregamento/deploy.
 * Uso: `await getAiRuntime(db).flows.describePhoto(input, { context: { auth: { uid } } })`.
 */
export function getAiRuntime(db: Firestore): AiRuntime {
  runtime ??= createAiRuntime(db);
  return runtime;
}
