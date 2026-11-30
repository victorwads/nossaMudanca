import { defineSecret } from 'firebase-functions/params';
import type { AiProvider } from './providers.js';

/**
 * Chaves dos provedores de IA, sempre no Secret Manager (nada no código).
 * Criar em produção: `firebase functions:secrets:set OPENAI_API_KEY` (idem ANTHROPIC/GEMINI).
 * Em dev: functions/.secret.local (ignorado pelo git; modelo em .secret.local.example).
 *
 * ATENÇÃO: só passe AI_SECRETS no `secrets` de uma função depois de criar os três secrets;
 * caso contrário o deploy falha. Hoje nenhuma função exportada referencia estes secrets.
 */
export const OPENAI_API_KEY = defineSecret('OPENAI_API_KEY');
export const ANTHROPIC_API_KEY = defineSecret('ANTHROPIC_API_KEY');
export const GEMINI_API_KEY = defineSecret('GEMINI_API_KEY');

export const AI_SECRETS = [OPENAI_API_KEY, ANTHROPIC_API_KEY, GEMINI_API_KEY];

export type AiKeys = Partial<Record<AiProvider, string>>;

const SECRET_BY_PROVIDER = { openai: OPENAI_API_KEY, anthropic: ANTHROPIC_API_KEY, google: GEMINI_API_KEY } as const;

/** Lê as chaves disponíveis em tempo de execução (vazias = provedor indisponível). */
export function readAiKeys(env: Record<string, string | undefined> = process.env): AiKeys {
  const keys: AiKeys = {};
  for (const [provider, secret] of Object.entries(SECRET_BY_PROVIDER) as [AiProvider, typeof OPENAI_API_KEY][]) {
    // Em runtime o Functions injeta o secret em process.env[nome] (é o que secret.value() lê);
    // ler o env direto evita o aviso de "secret ausente" quando o provedor não está configurado.
    const value = env[secret.name]?.trim();
    if (value) keys[provider] = value;
  }
  return keys;
}
