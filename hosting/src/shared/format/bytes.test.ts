import { describe, expect, it } from 'vitest';
import { formatMegabytes } from './bytes';

describe('formatMegabytes', () => {
  it('usa uma casa decimal abaixo de 10 MB', () => {
    expect(formatMegabytes(1.5 * 1024 * 1024, 'en-US')).toBe('1.5');
    expect(formatMegabytes(1.5 * 1024 * 1024, 'pt-BR')).toBe('1,5');
  });
  it('arredonda a partir de 10 MB e mostra zero sem casas', () => {
    expect(formatMegabytes(123.4 * 1024 * 1024, 'en-US')).toBe('123');
    expect(formatMegabytes(0, 'en-US')).toBe('0');
  });
});
