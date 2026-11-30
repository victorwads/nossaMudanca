export const AI_TEXT_PROVIDERS = [
  'auto',
  'gemini-nano-local',
  'google-ai-studio',
  'google-vertex',
  'openai',
  'anthropic',
] as const;
export type AiTextProvider = (typeof AI_TEXT_PROVIDERS)[number];

/** users/{uid}.ai (docs/data-model.md, "IA por usuário"). */
export interface AiSettings {
  /** Interruptor geral dos serviços de IA. */
  enabled: boolean;
  /** Busca inteligente com o modelo de embeddings rodando no aparelho. */
  onDeviceEmbeddings: boolean;
  textProvider: AiTextProvider;
}

export const DEFAULT_AI_SETTINGS: AiSettings = {
  enabled: false,
  onDeviceEmbeddings: false,
  textProvider: 'auto',
};

export function isAiTextProvider(value: unknown): value is AiTextProvider {
  return typeof value === 'string' && (AI_TEXT_PROVIDERS as readonly string[]).includes(value);
}

/** Lê o campo `ai` do documento do usuário com valores padrão para o que faltar. */
export function parseAiSettings(value: unknown): AiSettings {
  const raw = (value ?? {}) as Partial<Record<keyof AiSettings, unknown>>;
  return {
    enabled: raw.enabled === true,
    onDeviceEmbeddings: raw.onDeviceEmbeddings === true,
    textProvider:
      raw.textProvider === 'google'
        ? 'google-ai-studio'
        : isAiTextProvider(raw.textProvider)
          ? raw.textProvider
          : 'auto',
  };
}

/** A busca no aparelho só roda com a IA ligada. */
export const embeddingsActive = (settings: AiSettings): boolean =>
  settings.enabled && settings.onDeviceEmbeddings;
