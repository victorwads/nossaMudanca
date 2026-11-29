import type { Firestore } from 'firebase-admin/firestore';
import { InvalidGrantError } from '@modelcontextprotocol/sdk/server/auth/errors.js';

/** Armazena segredos OAuth (sempre pelo digest, nunca o valor em claro). */
export interface OAuthStore {
  get<T>(collection: string, id: string): Promise<T | undefined>;
  put<T>(collection: string, id: string, value: T): Promise<void>;
  /** Valida e remove atomicamente credenciais de uso único (entre instâncias). */
  consume<T>(collection: string, id: string, validate: (value: T) => void): Promise<T>;
  remove(collection: string, id: string): Promise<void>;
}

/** Coleções oauth_* no Firestore; as rules negam acesso de clientes. */
export class FirestoreOAuthStore implements OAuthStore {
  constructor(private readonly db: Firestore) {}

  private ref(collection: string, id: string) {
    return this.db.collection('oauth_' + collection).doc(id);
  }

  async get<T>(collection: string, id: string): Promise<T | undefined> {
    const snapshot = await this.ref(collection, id).get();
    return snapshot.exists ? (snapshot.data() as T) : undefined;
  }

  async put<T>(collection: string, id: string, value: T): Promise<void> {
    await this.ref(collection, id).set(JSON.parse(JSON.stringify(value)) as Record<string, unknown>);
  }

  consume<T>(collection: string, id: string, validate: (value: T) => void): Promise<T> {
    return this.db.runTransaction(async (transaction) => {
      const ref = this.ref(collection, id);
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) throw new InvalidGrantError('Credencial inválida ou já utilizada.');
      const value = snapshot.data() as T;
      validate(value);
      transaction.delete(ref);
      return value;
    });
  }

  async remove(collection: string, id: string): Promise<void> {
    await this.ref(collection, id).delete();
  }
}

/** Implementação em memória (testes). */
export class MemoryOAuthStore implements OAuthStore {
  readonly data = new Map<string, unknown>();
  async get<T>(collection: string, id: string) {
    return this.data.get(collection + '/' + id) as T | undefined;
  }
  async put<T>(collection: string, id: string, value: T) {
    this.data.set(collection + '/' + id, JSON.parse(JSON.stringify(value)));
  }
  async consume<T>(collection: string, id: string, validate: (value: T) => void) {
    const value = this.data.get(collection + '/' + id) as T | undefined;
    if (value === undefined) throw new InvalidGrantError('Credencial inválida ou já utilizada.');
    validate(value);
    this.data.delete(collection + '/' + id);
    return value;
  }
  async remove(collection: string, id: string) {
    this.data.delete(collection + '/' + id);
  }
}
