import { describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { InvalidGrantError } from '@modelcontextprotocol/sdk/server/auth/errors.js';
import { AppOAuthProvider } from '../auth/provider.js';
import { MemoryOAuthStore } from '../auth/store.js';
import type { AppToolsPort } from '@nossa-mudanca/app-tools';
import { createApp, rejectionReason } from './app.js';

const BASE = 'http://127.0.0.1:2305/nossamudanca/southamerica-east1/mcp';

async function withServer<T>(run: (url: string) => Promise<T>) {
  const identities = {
    verify: async () => { throw new InvalidGrantError('Faça login novamente para autorizar.'); },
    get: async () => { throw new Error('unused'); },
  };
  const app = createApp({
    provider: new AppOAuthProvider(new MemoryOAuthStore(), identities, BASE),
    tools: {} as AppToolsPort,
    resolvePhoto: async () => null,
    emulator: true,
  });
  const server = app.listen(0);
  try {
    return await run(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
  } finally {
    server.close();
  }
}

const body = JSON.stringify({ flow: 'a'.repeat(43), idToken: 'x', consent: true });

describe('/mcp/complete', () => {
  it('aceita Origin null quando o navegador marca same-origin, e explica o motivo da recusa', async () => {
    await withServer(async (url) => {
      const res = await fetch(url + '/mcp/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'null', 'Sec-Fetch-Site': 'same-origin' },
        body,
      });
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ error: 'access_denied', reason: 'Faça login novamente para autorizar.' });
    });
  });

  it('recusa outra origem', async () => {
    await withServer(async (url) => {
      const res = await fetch(url + '/mcp/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example', 'Sec-Fetch-Site': 'cross-site' },
        body,
      });
      expect(await res.json()).toMatchObject({ error: 'invalid_origin' });
    });
  });

  it('a página de login permite enviar Origin no POST', async () => {
    await withServer(async (url) => {
      const res = await fetch(url + '/mcp/login?flow=x');
      expect(res.headers.get('referrer-policy')).toBe('same-origin');
    });
  });

  it('motivo usa o código do Firebase sem dados sensíveis', () => {
    expect(rejectionReason(Object.assign(new Error('Firebase ID token has expired.'), { code: 'auth/id-token-expired' }))).toEqual({
      reason: 'auth/id-token-expired',
      detail: 'Firebase ID token has expired.',
    });
  });
});
