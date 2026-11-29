import type { Response } from 'express';
import type {
  AuthorizationParams,
  OAuthServerProvider,
} from '@modelcontextprotocol/sdk/server/auth/provider.js';
import type { OAuthRegisteredClientsStore } from '@modelcontextprotocol/sdk/server/auth/clients.js';
import type {
  OAuthClientInformationFull,
  OAuthTokenRevocationRequest,
  OAuthTokens,
} from '@modelcontextprotocol/sdk/shared/auth.js';
import type { AuthInfo } from '@modelcontextprotocol/sdk/server/auth/types.js';
import {
  InvalidGrantError,
  InvalidRequestError,
  InvalidScopeError,
  InvalidTokenError,
} from '@modelcontextprotocol/sdk/server/auth/errors.js';
import type { IdentityService } from './identity.js';
import type { OAuthStore } from './store.js';
import { digest, now, requireAppIdentity, secret, validateRedirect } from './security.js';

/** Pedido de autorização aguardando o login do usuário. */
interface Flow {
  clientId: string;
  redirectUri: string;
  challenge: string;
  scopes: string[];
  state: string;
  resource: string;
  expires: number;
}
interface Code extends Flow {
  uid: string;
  issued: number;
}
interface Token {
  clientId: string;
  uid: string;
  scopes: string[];
  resource: string;
  expires: number;
  issued: number;
  kind: 'access' | 'refresh';
}

export const SCOPE = 'mcp';
const FLOW_TTL = 600;
const CODE_TTL = 120;
const ACCESS_TTL = 3600;
const REFRESH_TTL = 30 * 86400;

/**
 * Servidor de autorização OAuth 2.1 (PKCE S256, registro dinâmico) cujo login é o
 * Firebase Auth do app. Tokens opacos guardados por digest; cada token carrega o uid.
 */
export class AppOAuthProvider implements OAuthServerProvider {
  readonly clientsStore: OAuthRegisteredClientsStore;

  constructor(
    readonly store: OAuthStore,
    readonly identities: IdentityService,
    readonly baseUrl: string,
  ) {
    this.clientsStore = {
      getClient: (id) => store.get<OAuthClientInformationFull>('clients', digest(id)),
      registerClient: async (client) => {
        if (client.redirect_uris.length === 0 || client.redirect_uris.length > 10)
          throw new InvalidRequestError('Informe entre um e dez redirects.');
        client.redirect_uris.forEach((uri) => validateRedirect(String(uri)));
        const registered = { ...client, client_id: secret(), client_id_issued_at: now() };
        await store.put('clients', digest(registered.client_id), registered);
        return registered;
      },
    };
  }

  /** URL do endpoint MCP (resource indicator, RFC 8707). */
  get resource(): string {
    return this.baseUrl + '/mcp';
  }

  private checkResource(resource?: URL) {
    if (resource && resource.href !== this.resource) throw new InvalidRequestError('Resource inválido.');
  }

  async authorize(client: OAuthClientInformationFull, params: AuthorizationParams, res: Response) {
    this.checkResource(params.resource);
    const scopes = params.scopes?.length ? params.scopes : [SCOPE];
    if (scopes.some((scope) => scope !== SCOPE)) throw new InvalidScopeError('Scope inválido.');
    if (!/^[A-Za-z0-9_-]{43}$/.test(params.codeChallenge))
      throw new InvalidRequestError('PKCE S256 obrigatório.');
    const flow = secret();
    await this.store.put<Flow>('flows', digest(flow), {
      clientId: client.client_id,
      redirectUri: params.redirectUri,
      challenge: params.codeChallenge,
      scopes,
      state: params.state ?? '',
      resource: this.resource,
      expires: now() + FLOW_TTL,
    });
    res.redirect(this.baseUrl + '/mcp/login?flow=' + encodeURIComponent(flow));
  }

  /** Dados exibidos na tela de consentimento. */
  async describeFlow(flowId: string) {
    const flow = await this.store.get<Flow>('flows', digest(flowId));
    if (!flow || flow.expires <= now()) throw new InvalidGrantError('Solicitação expirada.');
    const client = await this.clientsStore.getClient(flow.clientId);
    return { clientName: client?.client_name ?? 'Cliente MCP', redirectUri: flow.redirectUri };
  }

  /** Login + consentimento concluídos: troca o flow por um código de uso único. */
  async complete(flowId: string, idToken: string): Promise<string> {
    const identity = await this.identities.verify(idToken);
    requireAppIdentity(identity);
    const flow = await this.store.consume<Flow>('flows', digest(flowId), (value) => {
      if (value.expires <= now()) throw new InvalidGrantError('Solicitação expirada.');
    });
    const code = secret();
    await this.store.put<Code>('codes', digest(code), {
      ...flow,
      uid: identity.uid,
      issued: now(),
      expires: now() + CODE_TTL,
    });
    const redirect = new URL(flow.redirectUri);
    redirect.searchParams.set('code', code);
    if (flow.state) redirect.searchParams.set('state', flow.state);
    return redirect.href;
  }

  async challengeForAuthorizationCode(client: OAuthClientInformationFull, code: string) {
    const value = await this.store.get<Code>('codes', digest(code));
    if (!value || value.clientId !== client.client_id || value.expires <= now())
      throw new InvalidGrantError('Código inválido.');
    return value.challenge;
  }

  async exchangeAuthorizationCode(
    client: OAuthClientInformationFull,
    code: string,
    _verifier?: string,
    redirectUri?: string,
    resource?: URL,
  ): Promise<OAuthTokens> {
    this.checkResource(resource);
    const value = await this.store.consume<Code>('codes', digest(code), (stored) => {
      if (
        stored.expires <= now() ||
        stored.clientId !== client.client_id ||
        redirectUri !== stored.redirectUri
      )
        throw new InvalidGrantError('Código ou redirect inválido.');
    });
    return this.issue(value);
  }

  private async issue(
    value: Pick<Token, 'clientId' | 'uid' | 'scopes' | 'resource' | 'issued'>,
  ): Promise<OAuthTokens> {
    const identity = await this.identities.get(value.uid);
    requireAppIdentity(identity);
    if (identity.validAfter > value.issued) throw new InvalidGrantError('Sessão revogada.');
    const access = secret();
    const refresh = secret();
    await this.store.put<Token>('tokens', digest(access), {
      ...value,
      kind: 'access',
      expires: now() + ACCESS_TTL,
    });
    await this.store.put<Token>('tokens', digest(refresh), {
      ...value,
      kind: 'refresh',
      expires: now() + REFRESH_TTL,
    });
    return {
      access_token: access,
      refresh_token: refresh,
      token_type: 'Bearer',
      expires_in: ACCESS_TTL,
      scope: value.scopes.join(' '),
    };
  }

  async exchangeRefreshToken(
    client: OAuthClientInformationFull,
    refresh: string,
    scopes?: string[],
    resource?: URL,
  ): Promise<OAuthTokens> {
    this.checkResource(resource);
    // Rotação: o refresh token é consumido e um novo par é emitido.
    const value = await this.store.consume<Token>('tokens', digest(refresh), (stored) => {
      if (stored.kind !== 'refresh' || stored.expires <= now() || stored.clientId !== client.client_id)
        throw new InvalidGrantError('Refresh token inválido.');
      if (scopes?.some((scope) => !stored.scopes.includes(scope)))
        throw new InvalidScopeError('Scope inválido.');
    });
    return this.issue({ ...value, scopes: scopes ?? value.scopes });
  }

  async verifyAccessToken(token: string): Promise<AuthInfo> {
    const value = await this.store.get<Token>('tokens', digest(token));
    if (!value || value.kind !== 'access' || value.expires <= now() || value.resource !== this.resource)
      throw new InvalidTokenError('Token inválido.');
    try {
      const identity = await this.identities.get(value.uid);
      requireAppIdentity(identity);
      if (identity.validAfter > value.issued) throw new Error('revoked');
      return {
        token,
        clientId: value.clientId,
        scopes: value.scopes,
        expiresAt: value.expires,
        resource: new URL(value.resource),
        extra: {
          uid: identity.uid,
          email: identity.email,
          ...(identity.name ? { name: identity.name } : {}),
          ...(identity.photoURL ? { photoURL: identity.photoURL } : {}),
        },
      };
    } catch {
      throw new InvalidTokenError('Usuário sem acesso.');
    }
  }

  async revokeToken(client: OAuthClientInformationFull, request: OAuthTokenRevocationRequest) {
    const value = await this.store.get<Token>('tokens', digest(request.token));
    if (value?.clientId === client.client_id) await this.store.remove('tokens', digest(request.token));
  }
}
