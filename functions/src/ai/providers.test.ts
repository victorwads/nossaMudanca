import { describe, expect, it } from 'vitest';
import { AiUnavailableError, DEFAULT_MODELS, normalizePreference, resolveProvider } from './providers.js';

describe('resolveProvider', () => {
  it('usa a preferência explícita quando disponível', () => {
    expect(resolveProvider({ task: 'describe_photo', preference: 'anthropic', available: ['google', 'anthropic'] })).toEqual({
      provider: 'anthropic', model: DEFAULT_MODELS.anthropic, fallback: false,
    });
  });
  it('auto segue a ordem da tarefa', () => {
    expect(resolveProvider({ task: 'describe_photo', available: ['openai', 'anthropic'] }).provider).toBe('openai');
    expect(resolveProvider({ task: 'chat', available: ['openai', 'anthropic'] }).provider).toBe('anthropic');
  });
  it('cai no auto (fallback) quando o preferido não tem chave ou não suporta a tarefa', () => {
    expect(resolveProvider({ task: 'describe_photo', preference: 'openai', available: ['google'] })).toMatchObject({ provider: 'google', fallback: true });
    expect(resolveProvider({ task: 'transcribe', preference: 'anthropic', available: ['anthropic', 'openai'] })).toMatchObject({ provider: 'openai', fallback: true });
  });
  it('falha sem provedor', () => {
    expect(() => resolveProvider({ task: 'transcribe', available: ['anthropic'] })).toThrow(AiUnavailableError);
  });
  it('aceita modelo sobrescrito', () => {
    expect(resolveProvider({ task: 'ocr', available: ['google'], models: { google: 'x/y' } }).model).toBe('x/y');
  });
});

describe('normalizePreference', () => {
  it('gemini = google; desconhecido = auto', () => {
    expect(normalizePreference('gemini')).toBe('google');
    expect(normalizePreference('openai')).toBe('openai');
    expect(normalizePreference('foo')).toBe('auto');
    expect(normalizePreference(undefined)).toBe('auto');
  });
});
