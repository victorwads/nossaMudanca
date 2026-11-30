import { describe, expect, it } from 'vitest';
import { chunkText, estimateTokens } from './chunking';

const words = (count: number) => Array.from({ length: count }, (_, index) => `w${index}`).join(' ');

describe('chunkText', () => {
  it('texto vazio não gera trecho e texto curto vira um só', () => {
    expect(chunkText('   ')).toEqual([]);
    expect(chunkText('cabo  HDMI\n azul')).toEqual(['cabo HDMI azul']);
  });

  it('divide texto longo em trechos de ~400 tokens com sobreposição de ~50', () => {
    const chunks = chunkText(words(1000));
    // 400 tokens ≈ 307 palavras; sobreposição 50 tokens ≈ 38 palavras → passo 269.
    expect(chunks.length).toBe(4);
    for (const chunk of chunks) expect(estimateTokens(chunk)).toBeLessThanOrEqual(400);
    const first = chunks[0]!.split(' ');
    const second = chunks[1]!.split(' ');
    expect(first).toHaveLength(307);
    expect(second[0]).toBe('w269');
    expect(first.slice(-38)).toEqual(second.slice(0, 38));
    expect(chunks.at(-1)!.split(' ').at(-1)).toBe('w999');
  });

  it('nenhum trecho passa do contexto do modelo', () => {
    for (const chunk of chunkText(words(5000), 400, 50))
      expect(estimateTokens(chunk)).toBeLessThan(2048);
  });
});
