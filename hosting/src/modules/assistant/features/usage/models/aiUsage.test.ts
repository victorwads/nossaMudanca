import { describe, expect, it } from 'vitest';
import { parseAiUsage, usageDocumentId, usagePeriod, usageTokens } from './aiUsage';

describe('consumo de IA', () => {
  it('período mensal e ID {YYYY-MM}__{provider}__{model} sem barras', () => {
    expect(usagePeriod(new Date(2026, 0, 31))).toBe('2026-01');
    expect(usageDocumentId('2026-01', 'local', 'onnx/embeddinggemma 300m')).toBe(
      '2026-01__local__onnx-embeddinggemma-300m',
    );
  });

  it('lê contadores ausentes como zero e soma tokens', () => {
    const usage = parseAiUsage({ provider: 'local', model: 'm', requests: 3, inputTokens: 40 });
    expect(usage).toMatchObject({ kind: 'embedding', requests: 3, outputTokens: 0 });
    expect(usageTokens({ ...usage, outputTokens: 2 })).toBe(42);
  });
});
