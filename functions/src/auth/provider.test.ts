import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import type { Response } from 'express';
import type { OAuthClientInformationFull } from '@modelcontextprotocol/sdk/shared/auth.js';
import { AppOAuthProvider } from './provider.js';
import { MemoryOAuthStore } from './store.js';
import { requireAppIdentity, validateRedirect, type Identity } from './security.js';

const BASE = 'http://127.0.0.1:5001/nossamudanca/southamerica-east1/mcp';
const alice: Identity = { uid: 'alice', email: 'a@x.com', emailVerified: true, provider: 'google.com', disabled: false, validAfter: 0 };

function setup(identity: Identity = alice) {
  const identities = { verify: async () => identity, get: async () => identity };
  return new AppOAuthProvider(new MemoryOAuthStore(), identities, BASE);
}

const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
const challenge = createHash('sha256').update(verifier).digest('base64url');

async function authorize(provider: AppOAuthProvider) {
  const client = (await provider.clientsStore.registerClient!({
    redirect_uris: ['http://127.0.0.1:3334/callback'],
    client_name: 'DSH',
  } as OAuthClientInformationFull)) as OAuthClientInformationFull;
  let location = '';
  const res = { redirect: (url: string) => { location = url; } } as unknown as Response;
  await provider.authorize(client, {
    redirectUri: 'http://127.0.0.1:3334/callback',
    codeChallenge: challenge,
    state: 'xyz',
    resource: new URL(BASE + '/mcp'),
  }, res);
  const flow = new URL(location).searchParams.get('flow')!;
  expect(location.startsWith(BASE + '/mcp/login?flow=')).toBe(true);
  return { client, flow };
}

describe('OAuth com login do Firebase', () => {
  it('fluxo completo: autoriza, troca o código e o token age como o usuário', async () => {
    const provider = setup();
    const { client, flow } = await authorize(provider);
    expect(await provider.describeFlow(flow)).toEqual({ clientName: 'DSH', redirectUri: 'http://127.0.0.1:3334/callback' });
    const redirect = new URL(await provider.complete(flow, 'id-token'));
    expect(redirect.searchParams.get('state')).toBe('xyz');
    const code = redirect.searchParams.get('code')!;
    expect(await provider.challengeForAuthorizationCode(client, code)).toBe(challenge);
    const tokens = await provider.exchangeAuthorizationCode(client, code, verifier, 'http://127.0.0.1:3334/callback', new URL(BASE + '/mcp'));
    const info = await provider.verifyAccessToken(tokens.access_token);
    expect(info.extra).toEqual({ uid: 'alice', email: 'a@x.com' });
    // Código e flow são de uso único.
    await expect(provider.exchangeAuthorizationCode(client, code, verifier, 'http://127.0.0.1:3334/callback')).rejects.toThrow();
    await expect(provider.complete(flow, 'id-token')).rejects.toThrow();
    // Refresh rotaciona.
    const refreshed = await provider.exchangeRefreshToken(client, tokens.refresh_token!);
    await expect(provider.exchangeRefreshToken(client, tokens.refresh_token!)).rejects.toThrow();
    expect((await provider.verifyAccessToken(refreshed.access_token)).extra?.uid).toBe('alice');
  });

  it('rejeita resource de outro servidor e token inexistente', async () => {
    const provider = setup();
    const { client } = await authorize(provider);
    const res = { redirect: () => undefined } as unknown as Response;
    await expect(provider.authorize(client, { redirectUri: 'http://127.0.0.1:3334/callback', codeChallenge: challenge, resource: new URL('https://evil.example/mcp') }, res)).rejects.toThrow();
    await expect(provider.verifyAccessToken('nope')).rejects.toThrow();
  });

  it('usuário desativado ou não-Google não conclui o login', async () => {
    const provider = setup({ ...alice, disabled: true });
    const { flow } = await authorize(provider);
    await expect(provider.complete(flow, 'id-token')).rejects.toThrow();
    expect(() => requireAppIdentity({ ...alice, provider: 'password' })).toThrow();
    expect(() => requireAppIdentity({ ...alice, emailVerified: false })).toThrow();
  });

  it('aceita redirects HTTPS/loopback e recusa os inseguros', () => {
    for (const ok of ['https://example.com/cb', 'http://localhost:3334/cb', 'http://127.0.0.1:1/cb']) expect(() => validateRedirect(ok)).not.toThrow();
    for (const bad of ['http://evil.com/cb', 'javascript:alert(1)', 'https://u:p@example.com/cb', 'https://example.com/#t'])
      expect(() => validateRedirect(bad)).toThrow();
  });
});
