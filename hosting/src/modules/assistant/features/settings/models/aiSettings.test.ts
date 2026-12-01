import { describe, expect, it } from 'vitest';
import { embeddingsActive, parseAiSettings } from './aiSettings';

describe('preferências de IA', () => {
  it('usa padrões para campos ausentes ou inválidos', () => {
    expect(parseAiSettings(undefined)).toEqual({
      enabled: false,
      onDeviceEmbeddings: false,
      textProvider: 'auto',
      photoCloudFallback: false,
      audioCloudFallback: false,
      itemReviewEnabled: false,
      itemReviewProvider: 'chat',
      itemReviewCloud: false,
    });
    expect(parseAiSettings({ enabled: true, textProvider: 'gemini' }).textProvider).toBe('auto');
    expect(parseAiSettings({ textProvider: 'anthropic' }).textProvider).toBe('anthropic');
    expect(parseAiSettings({ textProvider: 'google' }).textProvider).toBe('google-ai-studio');
    expect(parseAiSettings({ textProvider: 'google-vertex' }).textProvider).toBe(
      'google-ai-studio',
    );
  });

  it('só autoriza fotos na nuvem com uma preferência booleana explícita', () => {
    expect(parseAiSettings({ photoCloudFallback: 'true' }).photoCloudFallback).toBe(false);
    expect(parseAiSettings({ photoCloudFallback: true }).photoCloudFallback).toBe(true);
  });

  it('requires separate, explicit consent for cloud audio', () => {
    expect(parseAiSettings({ audioCloudFallback: 'true' }).audioCloudFallback).toBe(false);
    expect(parseAiSettings({ photoCloudFallback: true }).audioCloudFallback).toBe(false);
    expect(parseAiSettings({ audioCloudFallback: true }).audioCloudFallback).toBe(true);
  });

  it('busca no aparelho só com a IA ligada', () => {
    expect(embeddingsActive(parseAiSettings({ enabled: false, onDeviceEmbeddings: true }))).toBe(
      false,
    );
    expect(embeddingsActive(parseAiSettings({ enabled: true, onDeviceEmbeddings: true }))).toBe(
      true,
    );
  });
});
