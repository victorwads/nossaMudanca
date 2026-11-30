import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import type { AiProvider, AiTask } from './providers.js';

export const MODALITIES = ['text', 'image', 'audio'] as const;
export type Modality = (typeof MODALITIES)[number];

/** Uso como o Genkit devolve (GenerationUsage); todos os campos são opcionais. */
export interface GenkitUsageLike {
  inputTokens?: number;
  outputTokens?: number;
  thoughtsTokens?: number;
  cachedContentTokens?: number;
  inputImages?: number;
  inputAudioFiles?: number;
}

/** Uso normalizado e igual para todos os provedores. */
export interface NormalizedUsage {
  provider: AiProvider;
  model: string;
  task: AiTask;
  kind: 'generate' | 'embedding' | 'transcription';
  modalities: Modality[];
  requests: number;
  inputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  images: number;
  audioFiles: number;
}

const count = (value: number | undefined) => (Number.isFinite(value) && (value as number) > 0 ? Math.round(value as number) : 0);

export function normalizeUsage(options: {
  provider: AiProvider;
  model: string;
  task: AiTask;
  modalities: Modality[];
  usage?: GenkitUsageLike;
  kind?: NormalizedUsage['kind'];
}): NormalizedUsage {
  const usage = options.usage ?? {};
  const modalities = [...new Set(options.modalities)].filter((m) => (MODALITIES as readonly string[]).includes(m));
  return {
    provider: options.provider,
    model: modelId(options.model),
    task: options.task,
    kind: options.kind ?? (options.task === 'transcribe' ? 'transcription' : 'generate'),
    modalities,
    requests: 1,
    inputTokens: count(usage.inputTokens),
    cachedInputTokens: count(usage.cachedContentTokens),
    outputTokens: count(usage.outputTokens),
    reasoningTokens: count(usage.thoughtsTokens),
    images: count(usage.inputImages) || (modalities.includes('image') ? 1 : 0),
    audioFiles: count(usage.inputAudioFiles) || (modalities.includes('audio') ? 1 : 0),
  };
}

/** Nome do modelo sem o prefixo do plugin (`googleai/gemini-2.5-flash` → `gemini-2.5-flash`). */
export function modelId(model: string): string {
  return model.includes('/') ? model.slice(model.indexOf('/') + 1) : model;
}

/** Período mensal `YYYY-MM` no fuso do app (America/Sao_Paulo). */
export function usagePeriod(date: Date, timeZone = 'America/Sao_Paulo'): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit' }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}`;
}

/** ID do agregado: `{YYYY-MM}__{provider}__{model}` (sem `/`, proibido em IDs do Firestore). */
export function usageDocId(period: string, provider: AiProvider, model: string): string {
  return [period, provider, modelId(model).replace(/[/\s]+/g, '_')].join('__');
}

/** Dados do `set(..., { merge: true })`: contadores só com increment, nunca leitura+escrita. */
export function usageUpdate(usage: NormalizedUsage, period: string, increment: (n: number) => unknown, now: unknown) {
  const byModality: Record<string, Record<string, unknown>> = {};
  for (const modality of usage.modalities) {
    const entry: Record<string, unknown> = { requests: increment(usage.requests) };
    if (modality === 'image') entry.images = increment(usage.images);
    if (modality === 'audio') entry.files = increment(usage.audioFiles);
    byModality[modality] = entry;
  }
  return {
    period,
    provider: usage.provider,
    model: usage.model,
    kind: usage.kind,
    requests: increment(usage.requests),
    inputTokens: increment(usage.inputTokens),
    cachedInputTokens: increment(usage.cachedInputTokens),
    outputTokens: increment(usage.outputTokens),
    reasoningTokens: increment(usage.reasoningTokens),
    images: increment(usage.images),
    byTask: { [usage.task]: { requests: increment(usage.requests) } },
    byModality,
    updatedAt: now,
  };
}

/** Registra o uso em users/{uid}/aiUsage/{YYYY-MM}__{provider}__{model} (Admin SDK; rules não deixam o app escrever). */
export async function recordUsage(db: Firestore, uid: string, usage: NormalizedUsage, now = new Date()): Promise<string> {
  const period = usagePeriod(now);
  const id = usageDocId(period, usage.provider, usage.model);
  await db
    .collection('users')
    .doc(uid)
    .collection('aiUsage')
    .doc(id)
    .set(usageUpdate(usage, period, (n) => FieldValue.increment(n), FieldValue.serverTimestamp()), { merge: true });
  return id;
}
