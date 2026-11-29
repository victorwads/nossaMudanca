import { describe, expect, it } from 'vitest';
import { PD01_MAX_LABELS } from '../services/pd01';
import { chunk, clampPrintCopies, DEFAULT_PRINT_COPIES, expandCopies } from './printCopies';

describe('cópias por caixa', () => {
  it('padrão 3 e limite de 1 a 20', () => {
    expect(DEFAULT_PRINT_COPIES).toBe(3);
    expect(clampPrintCopies(0)).toBe(1);
    expect(clampPrintCopies(25)).toBe(20);
    expect(clampPrintCopies(Number.NaN)).toBe(3);
  });

  it('repete cada caixa mantendo as cópias juntas', () => {
    expect(expandCopies(['A', 'B'], 3)).toEqual(['A', 'A', 'A', 'B', 'B', 'B']);
  });

  it('divide o envio em trabalhos da PD01', () => {
    const labels = expandCopies(
      Array.from({ length: 8 }, (_, index) => index),
      3,
    );
    const jobs = chunk(labels, PD01_MAX_LABELS);
    expect(jobs.map((job) => job.length)).toEqual([20, 4]);
  });
});
