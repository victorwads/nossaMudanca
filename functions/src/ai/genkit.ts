import { anthropic } from '@genkit-ai/anthropic';
import { openAI } from '@genkit-ai/compat-oai/openai';
import { googleAI } from '@genkit-ai/google-genai';
import { genkit, type Genkit } from 'genkit';
import type { AiProvider } from './providers.js';
import type { AiKeys } from './secrets.js';

export interface AiInstance {
  ai: Genkit;
  /** Provedores com chave configurada (os outros não são registrados). */
  available: AiProvider[];
}

/** Cria a instância do Genkit só com os plugins que têm chave (nada é lido do ambiente aqui). */
export function createAi(keys: AiKeys): AiInstance {
  const plugins = [];
  const available: AiProvider[] = [];
  if (keys.google) {
    plugins.push(googleAI({ apiKey: keys.google }));
    available.push('google');
  }
  if (keys.openai) {
    plugins.push(openAI({ apiKey: keys.openai }));
    available.push('openai');
  }
  if (keys.anthropic) {
    plugins.push(anthropic({ apiKey: keys.anthropic }));
    available.push('anthropic');
  }
  return { ai: genkit({ plugins }), available };
}
