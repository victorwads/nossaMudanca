import { describe, expect, it } from 'vitest';
import { summarizeToolResult } from '../models/chatEntry';
import { toToolResponse } from './chatTools';
import { toGeminiContents } from './firebaseAiChatProvider';

describe('toToolResponse', () => {
  it('converte JSON, erro e imagem', () => {
    expect(toToolResponse({ content: [{ type: 'text', text: '{"a":1}' }] })).toEqual({
      result: { a: 1 },
    });
    expect(
      toToolResponse({ isError: true, content: [{ type: 'text', text: 'not_found: x' }] }),
    ).toEqual({
      error: 'not_found: x',
    });
    const image = toToolResponse({
      content: [
        { type: 'image', data: 'AAAA', mimeType: 'image/jpeg' },
        { type: 'text', text: '{"path":"p"}' },
      ],
    });
    expect(image.result).toEqual({ path: 'p' });
    expect(image).toHaveProperty('note');
  });

  it('resume resultados longos', () => {
    const summary = summarizeToolResult({ result: { text: 'x'.repeat(2000) } });
    expect(summary.length).toBeLessThanOrEqual(601);
    expect(summarizeToolResult({ error: 'falhou' })).toBe('falhou');
  });
});

describe('toGeminiContents', () => {
  it('monta usuário, modelo (cru ou montado) e respostas de função', () => {
    const raw = {
      role: 'model',
      parts: [{ type: 'functionCall', functionCall: { name: 'x', args: {} } }],
    };
    expect(
      toGeminiContents([
        { role: 'user', text: 'oi' },
        { role: 'assistant', text: '', toolCalls: [{ id: 'c', name: 'x', args: {} }], raw },
        { role: 'tool', results: [{ id: 'c', name: 'x', response: { result: 1 } }] },
        { role: 'assistant', text: 'pronto', toolCalls: [] },
      ]),
    ).toEqual([
      { role: 'user', parts: [{ type: 'text', text: 'oi' }] },
      raw,
      {
        role: 'function',
        parts: [
          { type: 'functionResponse', functionResponse: { name: 'x', response: { result: 1 } } },
        ],
      },
      { role: 'model', parts: [{ type: 'text', text: 'pronto' }] },
    ]);
  });
});
