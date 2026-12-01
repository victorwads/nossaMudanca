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
  /** False em meses antigos, gravados antes de a saída ser contada (o campo não existe no documento). */
  outputRecorded: boolean;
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
    outputRecorded:
      (kind === 'generate' || kind === 'transcription') &&
      typeof data.outputTokens === 'number' &&
      Number.isFinite(data.outputTokens),
    embeddingTokens: count(data.embeddingTokens),
    estimatedRequests: count(data.estimatedRequests),
  };
}

/** Total de tokens do agregado (em embeddings, inputTokens = embeddingTokens). */
export const usageTokens = (usage: AiUsage): number => usage.inputTokens + usage.outputTokens;

/** Colunas da tabela mensal; saída é null quando o período não registrou saída. */
export interface UsageFigures {
  requests: number;
  /** Entrada sem cache (tokens novos). */
  freshInputTokens: number;
  cachedInputTokens: number;
  outputTokens: number | null;
  totalTokens: number;
  /** Alguma chamada teve os tokens estimados (ex.: Gemini Nano local). */
  estimated: boolean;
}

export interface UsageRow extends UsageFigures {
  provider: string;
  model: string;
  /** Embedding local não tem entrada em cache nem saída. */
  embedding: boolean;
}

/** Meses com consumo, do mais recente ao mais antigo; o mês atual sempre aparece. */
export function usageMonths(usage: readonly AiUsage[], current: string): string[] {
  const periods = new Set(usage.filter((entry) => entry.period).map((entry) => entry.period));
  periods.add(current);
  return [...periods].sort().reverse();
}

const figures = (entry: AiUsage): UsageFigures => ({
  requests: entry.requests,
  freshInputTokens: entry.inputTokens - entry.cachedInputTokens,
  cachedInputTokens: entry.cachedInputTokens,
  outputTokens: entry.outputRecorded ? entry.outputTokens : null,
  totalTokens: usageTokens(entry),
  estimated: entry.estimatedRequests > 0,
});

/** Linhas (provedor · modelo) do mês: geração antes de embeddings, das mais usadas para as menos usadas. */
export function monthUsageRows(usage: readonly AiUsage[], period: string): UsageRow[] {
  return usage
    .filter((entry) => entry.period === period && (entry.requests > 0 || usageTokens(entry) > 0))
    .map((entry) => ({
      ...figures(entry),
      provider: entry.provider,
      model: entry.model,
      embedding: entry.kind === 'embedding',
    }))
    .sort(
      (a, b) =>
        Number(a.embedding) - Number(b.embedding) ||
        b.totalTokens - a.totalTokens ||
        a.provider.localeCompare(b.provider) ||
        a.model.localeCompare(b.model),
    );
}

/** Soma do mês; a saída só some quando nenhuma linha a registrou. */
export function totalUsage(rows: readonly UsageRow[]): UsageFigures {
  const outputs = rows.filter((row) => row.outputTokens !== null);
  return {
    requests: rows.reduce((sum, row) => sum + row.requests, 0),
    freshInputTokens: rows.reduce((sum, row) => sum + row.freshInputTokens, 0),
    cachedInputTokens: rows.reduce((sum, row) => sum + row.cachedInputTokens, 0),
    outputTokens:
      outputs.length > 0 ? outputs.reduce((sum, row) => sum + (row.outputTokens ?? 0), 0) : null,
    totalTokens: rows.reduce((sum, row) => sum + row.totalTokens, 0),
    estimated: rows.some((row) => row.estimated),
  };
}
