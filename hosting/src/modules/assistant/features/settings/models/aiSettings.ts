export const AI_TEXT_PROVIDERS = [
  'auto',
  'gemini-nano-local',
  'google-ai-studio',
  'openai',
  'anthropic',
] as const;
export type AiTextProvider = (typeof AI_TEXT_PROVIDERS)[number];

export type ItemReviewProvider = 'chat' | 'gemini-nano-local' | 'openai';

/** users/{uid}.ai (docs/data-model.md, "IA por usuário"). */
export interface AiSettings {
  /** Interruptor geral dos serviços de IA. */
  enabled: boolean;
  /** Busca inteligente com o modelo de embeddings rodando no aparelho. */
  onDeviceEmbeddings: boolean;
  textProvider: AiTextProvider;
  /** Authorizes sending pending photos to Google AI when local analysis fails. */
  photoCloudFallback: boolean;
  /** Separate opt-in for box recordings. */
  audioCloudFallback: boolean;
  itemReviewEnabled: boolean;
  itemReviewProvider: ItemReviewProvider;
  itemReviewCloud: boolean;
  /** Off by default: the automatic review only takes boxes this user contributed to. */
  itemReviewAllBoxes: boolean;
}

/** Every AI feature is on by default (opt-out); only media cloud fallbacks stay opt-in. */
export const DEFAULT_AI_SETTINGS: AiSettings = {
  enabled: true,
  onDeviceEmbeddings: true,
  textProvider: 'auto',
  photoCloudFallback: false,
  audioCloudFallback: false,
  itemReviewEnabled: true,
  itemReviewProvider: 'chat',
  itemReviewCloud: true,
  itemReviewAllBoxes: false,
};

export function isAiTextProvider(value: unknown): value is AiTextProvider {
  return typeof value === 'string' && (AI_TEXT_PROVIDERS as readonly string[]).includes(value);
}

/** Lê o campo `ai` do documento do usuário com valores padrão para o que faltar. */
export function parseAiSettings(value: unknown): AiSettings {
  const raw = (value ?? {}) as Partial<Record<keyof AiSettings, unknown>>;
  return {
    enabled: raw.enabled !== false,
    onDeviceEmbeddings:
      typeof raw.onDeviceEmbeddings === 'boolean'
        ? raw.onDeviceEmbeddings
        : DEFAULT_AI_SETTINGS.onDeviceEmbeddings,
    photoCloudFallback: raw.photoCloudFallback === true,
    audioCloudFallback: raw.audioCloudFallback === true,
    itemReviewEnabled: raw.itemReviewEnabled !== false,
    itemReviewProvider:
      raw.itemReviewProvider === 'gemini-nano-local' || raw.itemReviewProvider === 'openai'
        ? raw.itemReviewProvider
        : 'chat',
    itemReviewCloud: raw.itemReviewCloud !== false,
    itemReviewAllBoxes: raw.itemReviewAllBoxes === true,
    textProvider:
      raw.textProvider === 'google' || raw.textProvider === 'google-vertex'
        ? 'google-ai-studio'
        : isAiTextProvider(raw.textProvider)
          ? raw.textProvider
          : DEFAULT_AI_SETTINGS.textProvider,
  };
}

/** A busca no aparelho só roda com a IA ligada. */
export const embeddingsActive = (settings: AiSettings): boolean =>
  settings.enabled && settings.onDeviceEmbeddings;
