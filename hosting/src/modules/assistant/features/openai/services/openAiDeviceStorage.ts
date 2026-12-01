/** Used until the account picks a model or the model list reveals a newer Luna. */
export const DEFAULT_OPENAI_MODEL = 'gpt-6-luna';
export type OpenAiTier = 'flex' | 'default';
export interface OpenAiDeviceConfig {
  apiKey: string;
  tier: OpenAiTier;
  /** Model ID for chat, reviews and the photo queue; absent means DEFAULT_OPENAI_MODEL. */
  model?: string;
}

export const openAiModelOf = (config: OpenAiDeviceConfig) => config.model ?? DEFAULT_OPENAI_MODEL;

const MODEL_ID = /^[\w.:-]{1,100}$/;
export const parseOpenAiModel = (value: unknown): string | null =>
  typeof value === 'string' && MODEL_ID.test(value) ? value : null;
const event = 'nossaMudanca.openai.changed';
const keyFor = (uid: string) => `nossaMudanca.ai.openai.v1:${uid}`;

export function readOpenAiStorage(uid: string | null) {
  try {
    return uid ? window.localStorage.getItem(keyFor(uid)) : null;
  } catch {
    return null;
  }
}

export function parseOpenAiStorage(raw: string | null): OpenAiDeviceConfig {
  try {
    const config = JSON.parse(raw ?? '{}') as Partial<OpenAiDeviceConfig> | null;
    return {
      apiKey: typeof config?.apiKey === 'string' ? config.apiKey : '',
      tier: config?.tier === 'default' ? 'default' : 'flex',
    };
  } catch {
    return { apiKey: '', tier: 'flex' };
  }
}

/** Kept for compatibility with previously stored browser preferences and test fixtures. */
export function saveOpenAiStorage(uid: string | null, config: OpenAiDeviceConfig): boolean {
  if (!uid) return false;
  try {
    if (!config.apiKey && config.tier === 'flex') window.localStorage.removeItem(keyFor(uid));
    else window.localStorage.setItem(keyFor(uid), JSON.stringify(config));
    window.dispatchEvent(new Event(event));
    return true;
  } catch {
    return false;
  }
}

export function clearLegacyOpenAiStorage(uid: string | null): boolean {
  if (!uid) return false;
  try {
    window.localStorage.removeItem(keyFor(uid));
    window.dispatchEvent(new Event(event));
    return true;
  } catch {
    return false;
  }
}

export function watchOpenAiStorage(notify: () => void) {
  window.addEventListener('storage', notify);
  window.addEventListener(event, notify);
  return () => {
    window.removeEventListener('storage', notify);
    window.removeEventListener(event, notify);
  };
}
