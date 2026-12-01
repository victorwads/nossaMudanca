/** Configuração pública e URL base do servidor MCP (issuer OAuth). */

export const PROJECT_ID = 'nossamudanca';
export const REGION = 'southamerica-east1';
export const PRODUCTION_BASE_URL = 'https://nossamudanca.web.app';
export const EMULATOR_BASE_URL = `http://127.0.0.1:2305/${PROJECT_ID}/${REGION}/mcp`;

/** Configuração web (pública) do Firebase, usada pela página de login do OAuth. */
export const FIREBASE_WEB_CONFIG = {
  apiKey: 'AIzaSyDg8uBt6Hdo1FuUJFcZ1r4mUGDVPECt4Bs',
  authDomain: 'nossamudanca.firebaseapp.com',
  projectId: PROJECT_ID,
  appId: '1:106981619445:web:3e16becaf8bcadd78637bc',
};

export type Env = Record<string, string | undefined>;

export const isEmulator = (env: Env) => env.FUNCTIONS_EMULATOR === 'true';

/**
 * Raiz pública das rotas da função (issuer). Nunca deriva de cabeçalhos da requisição.
 * MCP_BASE_URL sobrescreve: em produção só HTTPS; no emulador só HTTP loopback.
 */
export function baseUrl(env: Env): string {
  const emulator = isEmulator(env);
  const configured = env.MCP_BASE_URL?.trim();
  if (!configured) return emulator ? EMULATOR_BASE_URL : PRODUCTION_BASE_URL;
  const url = new URL(configured);
  const loopback = ['localhost', '127.0.0.1'].includes(url.hostname);
  const allowed = emulator ? url.protocol === 'http:' && loopback : url.protocol === 'https:';
  if (!allowed || url.username || url.password || url.search || url.hash) {
    throw new Error(
      emulator ? 'MCP_BASE_URL deve ser HTTP loopback no emulador.' : 'MCP_BASE_URL deve ser HTTPS.',
    );
  }
  return url.href.replace(/\/+$/, '');
}
