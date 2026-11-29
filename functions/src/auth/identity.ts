import type { Auth, UserRecord } from 'firebase-admin/auth';
import { InvalidGrantError } from '@modelcontextprotocol/sdk/server/auth/errors.js';
import type { Identity } from './security.js';

export interface IdentityService {
  /** Verifica um ID token do Firebase Auth recém-emitido (login interativo). */
  verify(idToken: string): Promise<Identity>;
  get(uid: string): Promise<Identity>;
}

/** Login interativo precisa ser recente para valer como consentimento. */
const MAX_LOGIN_AGE_SECONDS = 600;

export class FirebaseIdentityService implements IdentityService {
  constructor(private readonly auth: Auth) {}

  private fromUser(user: UserRecord): Identity {
    return {
      uid: user.uid,
      email: user.email ?? '',
      ...(user.displayName ? { name: user.displayName } : {}),
      ...(user.photoURL ? { photoURL: user.photoURL } : {}),
      emailVerified: user.emailVerified,
      provider: user.providerData.some((p) => p.providerId === 'google.com') ? 'google.com' : '',
      disabled: user.disabled,
      validAfter: user.tokensValidAfterTime
        ? Math.floor(Date.parse(user.tokensValidAfterTime) / 1000)
        : 0,
    };
  }

  async verify(idToken: string): Promise<Identity> {
    // checkRevoked = true: sessões revogadas no Firebase não autorizam.
    const decoded = await this.auth.verifyIdToken(idToken, true);
    if (decoded.firebase.sign_in_provider !== 'google.com' || decoded.email_verified !== true) {
      throw new InvalidGrantError('Login Google verificado obrigatório.');
    }
    if (Math.floor(Date.now() / 1000) - decoded.auth_time > MAX_LOGIN_AGE_SECONDS) {
      throw new InvalidGrantError('Faça login novamente para autorizar.');
    }
    return this.fromUser(await this.auth.getUser(decoded.uid));
  }

  async get(uid: string): Promise<Identity> {
    return this.fromUser(await this.auth.getUser(uid));
  }
}
