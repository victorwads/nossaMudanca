/** Used until the account picks a model or the model list reveals a newer Haiku. */
export const DEFAULT_ANTHROPIC_MODEL = 'claude-haiku-5-5';

export interface AnthropicConfig {
  apiKey: string;
  /** Model ID for chat, reviews and the photo queue; absent means DEFAULT_ANTHROPIC_MODEL. */
  model?: string;
}

export const anthropicModelOf = (config: AnthropicConfig) =>
  config.model ?? DEFAULT_ANTHROPIC_MODEL;
