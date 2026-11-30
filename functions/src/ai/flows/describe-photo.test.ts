import { genkit } from 'genkit';
import { describe, expect, it } from 'vitest';
import type { NormalizedUsage } from '../usage.js';
import { defineDescribePhotoFlow } from './describe-photo.js';

/** Genkit com um modelo falso (sem rede) que devolve JSON e uso. */
function setup(preference: 'auto' | 'openai' = 'auto') {
  const ai = genkit({});
  const requests: unknown[] = [];
  ai.defineModel({ name: 'fake/vision', supports: { media: true, output: ['json'] } }, async (request) => {
    requests.push(request);
    return {
      message: { role: 'model', content: [{ text: JSON.stringify({ description: 'Caixa com pratos', extractedText: 'FRÁGIL', items: [{ name: 'prato', quantity: 6 }] }) }] },
      finishReason: 'stop',
      usage: { inputTokens: 900, outputTokens: 80, cachedContentTokens: 100, inputImages: 1 },
    };
  });
  const recorded: [string, NormalizedUsage][] = [];
  const flow = defineDescribePhotoFlow(ai, {
    available: ['google'],
    models: { google: 'fake/vision' },
    loadPreference: async () => preference,
    recordUsage: async (uid, usage) => recorded.push([uid, usage]),
  });
  return { flow, requests, recorded };
}

const input = { image: { url: 'data:image/png;base64,iVBORw0KGgo=', contentType: 'image/png' }, hint: 'Cozinha' };

describe('describePhoto', () => {
  it('gera a análise, normaliza e registra o uso do usuário do contexto', async () => {
    const { flow, requests, recorded } = setup();
    const result = await flow(input, { context: { auth: { uid: 'u1' } } });
    expect(result).toMatchObject({
      description: 'Caixa com pratos', extractedText: 'FRÁGIL', items: [{ name: 'prato', quantity: 6 }],
      provider: 'google', model: 'vision', fallback: false,
      usage: { inputTokens: 900, cachedInputTokens: 100, outputTokens: 80, images: 1, modalities: ['text', 'image'] },
    });
    expect(recorded).toEqual([['u1', result.usage]]);
    expect(JSON.stringify(requests[0])).toContain('data:image/png;base64');
  });
  it('marca fallback quando a preferência não tem chave', async () => {
    const { flow } = setup('openai');
    expect((await flow(input, { context: { auth: { uid: 'u1' } } })).fallback).toBe(true);
  });
  it('exige uid no contexto e não registra uso', async () => {
    const { flow, recorded } = setup();
    await expect(flow(input)).rejects.toThrow(/context.auth.uid/);
    expect(recorded).toEqual([]);
  });
});
