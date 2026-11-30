import { describe, expect, it } from 'vitest';
import { readAiKeys } from './secrets.js';
import { modelId, normalizeUsage, usageDocId, usagePeriod, usageUpdate } from './usage.js';

describe('normalizeUsage', () => {
  it('mapeia o uso do Genkit e zera ausentes/inválidos', () => {
    const usage = normalizeUsage({
      provider: 'google', model: 'googleai/gemini-2.5-flash', task: 'describe_photo', modalities: ['text', 'image', 'image'],
      usage: { inputTokens: 1200, cachedContentTokens: 200, outputTokens: 300.4, thoughtsTokens: -1 },
    });
    expect(usage).toEqual({
      provider: 'google', model: 'gemini-2.5-flash', task: 'describe_photo', kind: 'generate', modalities: ['text', 'image'],
      requests: 1, inputTokens: 1200, cachedInputTokens: 200, outputTokens: 300, reasoningTokens: 0, images: 1, audioFiles: 0,
    });
  });
  it('transcribe vira kind transcription', () => {
    expect(normalizeUsage({ provider: 'openai', model: 'whisper', task: 'transcribe', modalities: ['audio'] })).toMatchObject({ kind: 'transcription', audioFiles: 1 });
  });
});

describe('documento de uso', () => {
  it('período no fuso de São Paulo', () => {
    expect(usagePeriod(new Date('2026-12-01T02:00:00Z'))).toBe('2026-11');
    expect(usagePeriod(new Date('2026-12-01T04:00:00Z'))).toBe('2026-12');
  });
  it('id {YYYY-MM}__{provider}__{model} sem barras', () => {
    expect(usageDocId('2026-11', 'openai', 'openai/gpt-5-mini')).toBe('2026-11__openai__gpt-5-mini');
    expect(usageDocId('2026-11', 'google', 'a/b/c')).toBe('2026-11__google__b_c');
    expect(modelId('claude-haiku-4-5')).toBe('claude-haiku-4-5');
  });
  it('só incrementos nos contadores, por modalidade e tarefa', () => {
    const usage = normalizeUsage({ provider: 'anthropic', model: 'anthropic/claude-haiku-4-5', task: 'ocr', modalities: ['text', 'image'], usage: { inputTokens: 10, outputTokens: 5 } });
    const data = usageUpdate(usage, '2026-11', (n) => ({ inc: n }), 'NOW');
    expect(data).toEqual({
      period: '2026-11', provider: 'anthropic', model: 'claude-haiku-4-5', kind: 'generate',
      requests: { inc: 1 }, inputTokens: { inc: 10 }, cachedInputTokens: { inc: 0 }, outputTokens: { inc: 5 }, reasoningTokens: { inc: 0 }, images: { inc: 1 },
      byTask: { ocr: { requests: { inc: 1 } } },
      byModality: { text: { requests: { inc: 1 } }, image: { requests: { inc: 1 }, images: { inc: 1 } } },
      updatedAt: 'NOW',
    });
  });
});

describe('readAiKeys', () => {
  it('só considera chaves não vazias', () => {
    expect(readAiKeys({ OPENAI_API_KEY: ' sk ', ANTHROPIC_API_KEY: '', GEMINI_API_KEY: undefined })).toEqual({ openai: 'sk' });
  });
});
