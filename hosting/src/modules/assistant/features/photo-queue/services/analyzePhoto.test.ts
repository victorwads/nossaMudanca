import type { FirebaseApp } from 'firebase/app';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { MediaContext, MediaEngine } from '../../media-queue/services/mediaEngines';
import { generatePhotoInCloud } from './cloudPhotoModel';
import { analyzePhotoWithAnthropic } from '../../media-queue/services/anthropicMedia';
import { analyzePhotoWithOpenAi } from '../../media-queue/services/openAiMedia';
import { promptNanoMedia } from '../../nano/services/nanoModel';
import { analyzePhoto, parsePhotoAnalysis } from './analyzePhoto';
import { normalizePhoto } from './normalizePhoto';

vi.mock('./normalizePhoto', () => ({ normalizePhoto: vi.fn() }));
vi.mock('./cloudPhotoModel', () => ({
  CLOUD_PHOTO_MODEL: 'google-test',
  generatePhotoInCloud: vi.fn(),
}));
vi.mock('../../media-queue/services/cloudMediaModel', () => ({
  CLOUD_MEDIA_PROVIDER: 'google-ai-studio',
}));
vi.mock('../../media-queue/services/openAiMedia', () => ({ analyzePhotoWithOpenAi: vi.fn() }));
vi.mock('../../media-queue/services/anthropicMedia', () => ({
  analyzePhotoWithAnthropic: vi.fn(),
}));
vi.mock('../../nano/services/nanoModel', () => ({
  NANO_MODEL: 'gemini-nano',
  NANO_PROVIDER: 'gemini-nano-local',
  NanoUnavailableError: class NanoUnavailableError extends Error {},
  promptNanoMedia: vi.fn(),
}));

const signal = new AbortController().signal;
const context = (order: MediaEngine[], openAi = true, anthropic = false): MediaContext => ({
  app: {} as FirebaseApp,
  language: 'pt-BR',
  order,
  openAi: openAi ? { apiKey: 'fixture-key', tier: 'flex', model: 'gpt-6.1-luna' } : null,
  anthropic: anthropic ? { apiKey: 'fixture-key', model: 'claude-haiku-5-5' } : null,
  onUsage: vi.fn(),
});
const json = '{"description":"Uma caixa","extractedText":"CX-001"}';
beforeEach(() => {
  vi.mocked(normalizePhoto).mockResolvedValue(new Blob(['jpeg'], { type: 'image/jpeg' }));
});
afterEach(() => vi.resetAllMocks());

it('accepts structured JSON wrapped in a Markdown fence by Gemini', () => {
  expect(
    parsePhotoAnalysis(
      '```json\n{"description":"Uma caixa","extractedText":"FRÁGIL\\nCX-001"}\n```',
    ),
  ).toEqual({
    description: 'Uma caixa',
    extractedText: 'FRÁGIL\nCX-001',
  });
});

it('does not accept missing OCR or plain text', () => {
  expect(() => parsePhotoAnalysis('{"description":"Uma caixa"}')).toThrow('invalidResponse');
  expect(() => parsePhotoAnalysis('Uma caixa')).toThrow('invalidResponse');
});

it('uses the device model first and never touches a provider after a success', async () => {
  vi.mocked(promptNanoMedia).mockResolvedValue(json);
  await expect(
    analyzePhoto(new Blob(['x']), context(['gemini-nano-local', 'openai']), signal),
  ).resolves.toEqual({ description: 'Uma caixa', extractedText: 'CX-001', model: 'gemini-nano' });
  expect(analyzePhotoWithOpenAi).not.toHaveBeenCalled();
});

it('goes straight to OpenAI with the chosen model when the order starts there', async () => {
  vi.mocked(analyzePhotoWithOpenAi).mockResolvedValue(json);
  const ctx = context(['openai']);
  await expect(analyzePhoto(new Blob(['x']), ctx, signal)).resolves.toEqual({
    description: 'Uma caixa',
    extractedText: 'CX-001',
    model: 'gpt-6.1-luna',
  });
  expect(promptNanoMedia).not.toHaveBeenCalled();
  expect(analyzePhotoWithOpenAi).toHaveBeenCalledWith(
    ctx.openAi,
    expect.any(Blob),
    expect.stringContaining('pt-BR'),
    expect.any(AbortSignal),
    ctx.onUsage,
  );
});

it('falls through the order: Nano, then OpenAI, then Google AI', async () => {
  vi.mocked(promptNanoMedia).mockRejectedValue(new Error('no model'));
  vi.mocked(analyzePhotoWithOpenAi).mockRejectedValue(new Error('OpenAI request failed (500)'));
  vi.mocked(generatePhotoInCloud).mockResolvedValue(json);
  await expect(
    analyzePhoto(
      new Blob(['x']),
      context(['gemini-nano-local', 'openai', 'google-ai-studio']),
      signal,
    ),
  ).resolves.toMatchObject({ model: 'google-test' });
  expect(generatePhotoInCloud).toHaveBeenCalledOnce();
});

it('reports the reason of the last provider and keeps the first failure as the earlier attempt', async () => {
  vi.mocked(promptNanoMedia).mockRejectedValue(new Error('no model'));
  vi.mocked(analyzePhotoWithOpenAi).mockRejectedValue(new Error('boom'));
  await expect(
    analyzePhoto(new Blob(['x']), context(['gemini-nano-local', 'openai']), signal),
  ).rejects.toMatchObject({ reason: 'cloud' });
  await expect(
    analyzePhoto(new Blob(['x']), context(['gemini-nano-local']), signal),
  ).rejects.toMatchObject({ reason: 'nano' });
  await expect(analyzePhoto(new Blob(['x']), context([]), signal)).rejects.toMatchObject({
    reason: 'nanoUnavailable',
  });
});

it('uses Anthropic for photos after OpenAI fails and records its model', async () => {
  vi.mocked(analyzePhotoWithOpenAi).mockRejectedValue(new Error('OpenAI request failed (500)'));
  vi.mocked(analyzePhotoWithAnthropic).mockResolvedValue(json);
  const ctx = context(['openai', 'anthropic'], true, true);
  await expect(analyzePhoto(new Blob(['x']), ctx, signal)).resolves.toEqual({
    description: 'Uma caixa',
    extractedText: 'CX-001',
    model: 'claude-haiku-5-5',
  });
  expect(analyzePhotoWithAnthropic).toHaveBeenCalledWith(
    ctx.anthropic,
    expect.any(Blob),
    expect.stringContaining('pt-BR'),
    expect.any(AbortSignal),
    ctx.onUsage,
  );
});
