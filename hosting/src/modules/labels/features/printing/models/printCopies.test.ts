import { describe, expect, it } from 'vitest';
import { PD01_MAX_LABELS } from '../services/pd01';
import {
  chunk,
  clampFragileCopies,
  clampPrintCopies,
  DEFAULT_FRAGILE_COPIES,
  DEFAULT_PRINT_COPIES,
  effectiveCounts,
  expandCopies,
  isValidCounts,
  printSequence,
} from './printCopies';

describe('cópias por caixa', () => {
  it('padrão 3 e limite de 0 a 20', () => {
    expect(DEFAULT_PRINT_COPIES).toBe(3);
    expect(clampPrintCopies(-1)).toBe(0);
    expect(clampPrintCopies(25)).toBe(20);
    expect(clampPrintCopies(Number.NaN)).toBe(3);
  });

  it('etiquetas FRÁGIL: padrão 2, de 0 a 20, logo depois das cópias da caixa frágil', () => {
    expect(DEFAULT_FRAGILE_COPIES).toBe(2);
    expect(clampFragileCopies(-1)).toBe(0);
    expect(clampFragileCopies(30)).toBe(20);
    const boxes = [
      { label: 'A', fragile: 'A!' },
      { label: 'B', fragile: null },
    ];
    expect(printSequence(boxes, 2, 2)).toEqual(['A', 'A', 'A!', 'A!', 'B', 'B']);
    expect(printSequence(boxes, 1, 0)).toEqual(['A', 'B']);
  });

  it('cópias 0 só com etiquetas FRÁGIL: nunca as duas em 0', () => {
    expect(isValidCounts({ copies: 0, fragileCopies: 2 }, true)).toBe(true);
    expect(isValidCounts({ copies: 0, fragileCopies: 0 }, true)).toBe(false);
    expect(isValidCounts({ copies: 0, fragileCopies: 2 }, false)).toBe(false);
    expect(isValidCounts({ copies: 1, fragileCopies: 0 }, false)).toBe(true);
    expect(effectiveCounts({ copies: 0, fragileCopies: 2 }, true)).toEqual({
      copies: 0,
      fragileCopies: 2,
    });
    // Sem caixa frágil (ou FRÁGIL em 0), cópias 0 viram 1 para não imprimir nada.
    expect(effectiveCounts({ copies: 0, fragileCopies: 2 }, false)).toEqual({
      copies: 1,
      fragileCopies: 2,
    });
    expect(effectiveCounts({ copies: 0, fragileCopies: 0 }, true)).toEqual({
      copies: 1,
      fragileCopies: 0,
    });
    const boxes = [
      { label: 'A', fragile: 'A!' },
      { label: 'B', fragile: null },
    ];
    expect(printSequence(boxes, 0, 2)).toEqual(['A!', 'A!']);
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
