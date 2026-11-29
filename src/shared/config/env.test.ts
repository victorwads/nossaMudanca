import { describe, expect, it } from 'vitest';
import { readFirebaseConfig } from './env';

describe('readFirebaseConfig', () => {
  it('retorna null sem as variáveis obrigatórias', () => {
    expect(readFirebaseConfig({})).toBeNull();
    expect(
      readFirebaseConfig({ apiKey: 'k', authDomain: 'd', projectId: '', appId: 'a' }),
    ).toBeNull();
  });

  it('monta a configuração quando completa', () => {
    const config = readFirebaseConfig({ apiKey: 'k', authDomain: 'd', projectId: 'p', appId: 'a' });
    expect(config).toEqual({
      apiKey: 'k',
      authDomain: 'd',
      projectId: 'p',
      appId: 'a',
      storageBucket: '',
      messagingSenderId: '',
    });
  });
});
