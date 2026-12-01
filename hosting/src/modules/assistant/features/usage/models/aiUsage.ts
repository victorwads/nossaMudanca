/** users/{uid}/aiUsage/{YYYY-MM}__{provider}__{model} (docs/data-model.md). */
export type AiUsageKind = 'generate' | 'embedding' | 'transcription';

export interface AiUsage {
  period: string;
  provider: string;
  model: string;
  kind: AiUsageKind;
  requests: number;
  inputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  embeddingTokens: number;
  estimatedRequests: number;
}

/** Mês no fuso do aparelho, ex.: "2026-12". */
export function usagePeriod(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** ID do agregado mensal; barras viram hífen para caber num ID de documento. */
export function usageDocumentId(period: string, provider: string, model: string): string {
  const safe = (value: string) => value.replace(/[/\s]+/g, '-');
  return `${period}__${safe(provider)}__${safe(model)}`;
}

const count = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : 0;

export function parseAiUsage(data: Record<string, unknown>): AiUsage {
  const kind = data.kind;
  return {
    period: typeof data.period === 'string' ? data.period : '',
    provider: typeof data.provider === 'string' ? data.provider : '',
    model: typeof data.model === 'string' ? data.model : '',
    kind: kind === 'generate' || kind === 'transcription' ? kind : 'embedding',
    requests: count(data.requests),
    inputTokens: count(data.inputTokens),
    cachedInputTokens: Math.max(
      0,
      Math.min(count(data.inputTokens), count(data.cachedInputTokens)),
    ),
    outputTokens: count(data.outputTokens),
    embeddingTokens: count(data.embeddingTokens),
    estimatedRequests: count(data.estimatedRequests),
  };
}

/** Total de tokens do agregado (em embeddings, inputTokens = embeddingTokens). */
export const usageTokens = (usage: AiUsage): number => usage.inputTokens + usage.outputTokens;
