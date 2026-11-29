import { createHash, randomBytes } from 'node:crypto';
import {
  InvalidClientMetadataError,
  InvalidGrantError,
} from '@modelcontextprotocol/sdk/server/auth/errors.js';

export const secret = () => randomBytes(32).toString('base64url');
export const digest = (value: string) => createHash('sha256').update(value).digest('base64url');
export const now = () => Math.floor(Date.now() / 1000);

export interface Identity {
  uid: string;
  email: string;
  name?: string;
  photoURL?: string;
  emailVerified: boolean;
  provider: string;
  disabled: boolean;
  /** Sessões emitidas antes disto (segundos) foram revogadas. */
  validAfter: number;
}

/** O app usa login Google: exige conta Google verificada e ativa. */
export function requireAppIdentity(identity: Identity): void {
  if (
    identity.disabled ||
    !identity.emailVerified ||
    identity.provider !== 'google.com' ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(identity.uid)
  ) {
    throw new InvalidGrantError('Entre com uma conta Google verificada.');
  }
}

/** Redirects de clientes: HTTPS ou loopback HTTP, sem credenciais nem fragmento. */
export function validateRedirect(uri: string): void {
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    throw new InvalidClientMetadataError('Redirect inválido.');
  }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (
    url.username ||
    url.password ||
    url.hash ||
    !(url.protocol === 'https:' || (url.protocol === 'http:' && loopback))
  ) {
    throw new InvalidClientMetadataError('Redirect deve usar HTTPS ou loopback local.');
  }
}
