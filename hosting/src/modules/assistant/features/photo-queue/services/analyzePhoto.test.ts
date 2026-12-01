import { expect, it } from 'vitest';
import { parsePhotoAnalysis } from './analyzePhoto';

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
