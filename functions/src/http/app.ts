import express from 'express';
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { authorizationHandler } from '@modelcontextprotocol/sdk/server/auth/handlers/authorize.js';
import { tokenHandler } from '@modelcontextprotocol/sdk/server/auth/handlers/token.js';
import { clientRegistrationHandler } from '@modelcontextprotocol/sdk/server/auth/handlers/register.js';
import { revocationHandler } from '@modelcontextprotocol/sdk/server/auth/handlers/revoke.js';
import { metadataHandler } from '@modelcontextprotocol/sdk/server/auth/handlers/metadata.js';
import { requireBearerAuth } from '@modelcontextprotocol/sdk/server/auth/middleware/bearerAuth.js';
import type { OAuthMetadata, OAuthProtectedResourceMetadata } from '@modelcontextprotocol/sdk/shared/auth.js';
import { registerAppPrompts, registerAppTools, type AppToolsPort } from '@nossa-mudanca/app-tools';
import { SCOPE, type AppOAuthProvider } from '../auth/provider.js';
import { loginPage } from './login-page.js';

export interface PhotoFile {
  contentType: string;
  data: Buffer;
}

export interface AppDependencies {
  provider: AppOAuthProvider;
  /** Porta das ferramentas (Firestore/Storage via Admin SDK). */
  tools: AppToolsPort;
  /** Resolve um link temporário de foto (token na URL) para o arquivo. */
  resolvePhoto: (token: string) => Promise<PhotoFile | null>;
  emulator: boolean;
}

/** Motivo seguro para log e resposta (códigos do Firebase Auth e mensagens próprias, nunca tokens). */
export function rejectionReason(error: unknown): { reason: string; detail?: string } {
  const code = (error as { code?: unknown } | null)?.code;
  const message = error instanceof Error ? error.message.slice(0, 300) : undefined;
  if (typeof code === 'string' && code) return { reason: code, ...(message ? { detail: message } : {}) };
  if (error instanceof Error && error.name === 'InvalidGrantError') return { reason: error.message };
  return { reason: error instanceof Error ? error.name : 'unknown', ...(message ? { detail: message } : {}) };
}

/**
 * Rotas relativas à raiz da função; funcionam tanto na URL direta do emulador
 * (/{projeto}/{região}/mcp/...) quanto via rewrites do Hosting na raiz do domínio.
 * Os caminhos absolutos ficam todos em provider.baseUrl (nunca nos cabeçalhos).
 */
export function createApp(deps: AppDependencies) {
  const { provider } = deps;
  const base = provider.baseUrl;
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '15mb' }));
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'no-referrer');
    next();
  });

  const oauthMetadata: OAuthMetadata = {
    issuer: base,
    authorization_endpoint: base + '/authorize',
    token_endpoint: base + '/token',
    registration_endpoint: base + '/register',
    revocation_endpoint: base + '/revoke',
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['client_secret_post', 'none'],
    revocation_endpoint_auth_methods_supported: ['client_secret_post'],
    scopes_supported: [SCOPE],
  };
  const resourceMetadata: OAuthProtectedResourceMetadata = {
    resource: provider.resource,
    authorization_servers: [base],
    scopes_supported: [SCOPE],
    resource_name: 'Nossa Mudança',
  };
  const resourceMetadataUrl = base + '/.well-known/oauth-protected-resource/mcp';

  // Descoberta. Com issuer em subcaminho (URL direta da função), clientes MCP caem no
  // fallback {issuer}/.well-known/openid-configuration, por isso ele também é servido.
  // Caminho específico primeiro: app.use casa por prefixo e o handler só atende '/'.
  app.use('/.well-known/oauth-protected-resource/mcp', metadataHandler(resourceMetadata));
  app.use('/.well-known/oauth-protected-resource', metadataHandler(resourceMetadata));
  app.use('/.well-known/oauth-authorization-server', metadataHandler(oauthMetadata));
  app.use(
    '/.well-known/openid-configuration',
    metadataHandler({
      ...oauthMetadata,
      jwks_uri: base + '/.well-known/jwks.json',
      subject_types_supported: ['public'],
      id_token_signing_alg_values_supported: ['RS256'],
    }),
  );
  app.get('/.well-known/jwks.json', (_req, res) => {
    res.json({ keys: [] });
  });

  app.use('/authorize', authorizationHandler({ provider }));
  app.use('/token', tokenHandler({ provider }));
  app.use('/register', clientRegistrationHandler({ clientsStore: provider.clientsStore }));
  app.use('/revoke', revocationHandler({ provider }));

  // Tela de consentimento + endpoints que ela chama (mesma origem).
  app.get('/mcp/login', (_req, res) => {
    res.set('X-Frame-Options', 'DENY');
    // same-origin: o fetch para /mcp/complete leva o Origin (no-referrer o anularia).
    res.set('Referrer-Policy', 'same-origin');
    res.type('html').send(loginPage({ emulator: deps.emulator }));
  });
  app.get('/mcp/flow', async (req, res) => {
    if (typeof req.query.flow !== 'string') {
      res.status(400).json({ error: 'invalid_request' });
      return;
    }
    try {
      res.json(await provider.describeFlow(req.query.flow));
    } catch {
      res.status(400).json({ error: 'invalid_grant' });
    }
  });
  const completeSchema = z.object({
    flow: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
    idToken: z.string().min(1).max(16000),
    consent: z.literal(true),
  });
  app.post('/mcp/complete', async (req, res) => {
    // O navegador precisa vir da nossa página de login, não de um site de terceiros. Com
    // Referrer-Policy no-referrer o navegador manda Origin: null em POST, então também vale
    // Sec-Fetch-Site: same-origin (definido pelo navegador, não por scripts).
    const origin = req.get('origin');
    const sameOrigin = origin === new URL(base).origin || req.get('sec-fetch-site') === 'same-origin';
    if (!sameOrigin) {
      console.warn(
        JSON.stringify({
          severity: 'WARNING',
          message: 'oauth_complete_rejected',
          reason: 'invalid_origin',
          origin: origin ?? null,
          secFetchSite: req.get('sec-fetch-site') ?? null,
        }),
      );
      res.status(403).json({ error: 'invalid_origin', reason: 'invalid_origin', message: 'Origem inválida.' });
      return;
    }
    const body = completeSchema.safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ error: 'invalid_request', message: 'Requisição inválida.' });
      return;
    }
    try {
      res.json({ redirect: await provider.complete(body.data.flow, body.data.idToken) });
    } catch (error) {
      const reason = rejectionReason(error);
      // Log estruturado sem token/flow: só o motivo (código do Firebase ou mensagem própria).
      console.warn(JSON.stringify({ severity: 'WARNING', message: 'oauth_complete_rejected', ...reason }));
      res.status(403).json({
        error: 'access_denied',
        reason: reason.reason,
        message: 'Não foi possível autorizar (' + reason.reason + '). Tente novamente pela IA.',
      });
    }
  });

  // Link temporário de foto (o token é a credencial; expira e revalida o membro).
  app.get('/mcp/photo/:token', async (req, res) => {
    const token = req.params.token;
    const file = /^[A-Za-z0-9_-]{43}$/.test(token) ? await deps.resolvePhoto(token) : null;
    if (!file) {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    res.set('Cache-Control', 'private, max-age=300');
    res.type(file.contentType).send(file.data);
  });

  app.all(
    '/mcp',
    requireBearerAuth({
      verifier: provider,
      requiredScopes: [SCOPE],
      resourceMetadataUrl,
    }),
    async (req, res) => {
      if (req.method !== 'POST') {
        res.status(405).set('Allow', 'POST').end();
        return;
      }
      const uid = req.auth?.extra?.uid;
      if (typeof uid !== 'string' || !uid) {
        res.status(401).json({ error: 'invalid_token' });
        return;
      }
      const server = new McpServer({ name: 'nossa-mudanca', version: '0.1.0' });
      const extra = req.auth?.extra ?? {};
      const ctx = {
        uid,
        name: typeof extra.name === 'string' ? extra.name : typeof extra.email === 'string' ? extra.email.split('@')[0] : undefined,
        photoURL: typeof extra.photoURL === 'string' ? extra.photoURL : undefined,
      };
      registerAppTools(server, deps.tools, ctx, {
        includeLegacyAliases: true,
        onUnexpectedError: (tool, error) =>
          console.error('Tool failed', tool, error instanceof Error ? error.message : error),
      });
      registerAppPrompts(server);
      // Sem sessão: cada POST é independente (escala horizontal sem estado).
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
      });
      res.on('close', () => {
        void transport.close();
        void server.close();
      });
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    },
  );

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Request failed', err instanceof Error ? err.message : 'UnknownError');
    if (!res.headersSent) res.status(500).json({ error: 'server_error' });
  });
  return app;
}
