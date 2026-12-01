import { describe, expect, it } from 'vitest';
import {
  monthUsageRows,
  parseAiUsage,
  totalUsage,
  usageDocumentId,
  usageMonths,
  usagePeriod,
  usageTokens,
} from './aiUsage';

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

  const doc = (data: Record<string, unknown>) =>
    parseAiUsage({ period: '2026-05', kind: 'generate', requests: 1, ...data });

  it('lista os meses com consumo, o mais novo primeiro, incluindo o atual', () => {
    const usage = [
      doc({ period: '2026-03' }),
      doc({ period: '2026-05' }),
      doc({ period: '2026-03' }),
    ];
    expect(usageMonths(usage, '2026-06')).toEqual(['2026-06', '2026-05', '2026-03']);
    expect(usageMonths([], '2026-06')).toEqual(['2026-06']);
  });

  it('separa entrada nova, cache e saída; mês antigo sem saída fica nulo', () => {
    const rows = monthUsageRows(
      [
        doc({
          provider: 'openai',
          model: 'a',
          inputTokens: 1000,
          cachedInputTokens: 400,
          outputTokens: 50,
        }),
        doc({ provider: 'google', model: 'old', inputTokens: 200 }),
        doc({
          provider: 'local',
          model: 'e',
          kind: 'embedding',
          inputTokens: 5000,
          outputTokens: 9,
        }),
        doc({ provider: 'x', model: 'other-month', period: '2026-04', inputTokens: 7 }),
      ],
      '2026-05',
    );
    expect(rows.map((row) => row.model)).toEqual(['a', 'old', 'e']);
    expect(rows[0]).toMatchObject({
      freshInputTokens: 600,
      cachedInputTokens: 400,
      outputTokens: 50,
      totalTokens: 1050,
    });
    expect(rows[1]?.outputTokens).toBeNull();
    expect(rows[2]?.outputTokens).toBeNull();
  });

  it('soma o mês e marca estimativa; sem nenhuma saída o total de saída é nulo', () => {
    const rows = monthUsageRows(
      [
        doc({
          provider: 'nano',
          model: 'n',
          inputTokens: 100,
          outputTokens: 20,
          estimatedRequests: 1,
        }),
        doc({
          provider: 'openai',
          model: 'a',
          requests: 2,
          inputTokens: 300,
          cachedInputTokens: 100,
        }),
      ],
      '2026-05',
    );
    expect(totalUsage(rows)).toEqual({
      requests: 3,
      freshInputTokens: 300,
      cachedInputTokens: 100,
      outputTokens: 20,
      totalTokens: 420,
      estimated: true,
    });
    expect(totalUsage(rows.filter((row) => row.provider === 'openai')).outputTokens).toBeNull();
  });
});
