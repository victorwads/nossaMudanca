/** Escolha de provedor/modelo por tarefa e preferência do usuário (sem chamar nada). */

export const AI_PROVIDERS = ['openai', 'anthropic', 'google'] as const;
export type AiProvider = (typeof AI_PROVIDERS)[number];
export type AiPreference = 'auto' | AiProvider;

export const AI_TASKS = ['describe_photo', 'ocr', 'transcribe', 'review_box', 'chat'] as const;
export type AiTask = (typeof AI_TASKS)[number];

/** Modelos padrão (nomes do registro do Genkit: `<plugin>/<modelo>`). Baratos e com visão. */
export const DEFAULT_MODELS: Record<AiProvider, string> = {
  google: 'googleai/gemini-2.5-flash',
  openai: 'openai/gpt-5-mini',
  anthropic: 'anthropic/claude-haiku-4-5',
};

/** Ordem do modo `auto` por tarefa (mais barato/adequado primeiro). Anthropic não aceita áudio. */
export const AUTO_ORDER: Record<AiTask, AiProvider[]> = {
  describe_photo: ['google', 'openai', 'anthropic'],
  ocr: ['google', 'openai', 'anthropic'],
  transcribe: ['google', 'openai'],
  review_box: ['anthropic', 'openai', 'google'],
  chat: ['anthropic', 'openai', 'google'],
};

/** Campo de `users/{uid}.ai` que guarda a preferência de cada tarefa. */
export const PREFERENCE_FIELD: Record<AiTask, 'visionProvider' | 'audioProvider' | 'textProvider'> = {
  describe_photo: 'visionProvider',
  ocr: 'visionProvider',
  transcribe: 'audioProvider',
  review_box: 'textProvider',
  chat: 'textProvider',
};

/** Aceita 'gemini' (nome usado no app) como sinônimo de 'google'; o resto vira 'auto'. */
export function normalizePreference(value: unknown): AiPreference {
  if (value === 'gemini') return 'google';
  return (AI_PROVIDERS as readonly unknown[]).includes(value) ? (value as AiProvider) : 'auto';
}

export class AiUnavailableError extends Error {
  constructor(readonly task: AiTask) {
    super(`Nenhum provedor de IA configurado para a tarefa ${task}.`);
    this.name = 'AiUnavailableError';
  }
}

export interface ProviderChoice {
  provider: AiProvider;
  model: string;
  /** true quando a preferência explícita não estava disponível e caiu no `auto`. */
  fallback: boolean;
}

export function resolveProvider(options: {
  task: AiTask;
  preference?: AiPreference;
  available: readonly AiProvider[];
  models?: Partial<Record<AiProvider, string>>;
}): ProviderChoice {
  const { task, available } = options;
  const preference = options.preference ?? 'auto';
  const order = AUTO_ORDER[task];
  const modelOf = (provider: AiProvider) => options.models?.[provider] ?? DEFAULT_MODELS[provider];
  if (preference !== 'auto' && order.includes(preference) && available.includes(preference)) {
    return { provider: preference, model: modelOf(preference), fallback: false };
  }
  const provider = order.find((candidate) => available.includes(candidate));
  if (!provider) throw new AiUnavailableError(task);
  return { provider, model: modelOf(provider), fallback: preference !== 'auto' };
}
