import { describe, expect, it } from 'vitest';
import { displayBytes, sumMedia } from './mediaUsage';

describe('uso de mídia na nuvem', () => {
  it('soma sizeBytes e ignora removidos', () => {
    expect(
      sumMedia([
        { sizeBytes: 100 },
        { sizeBytes: 50, deletedAt: '2026-01-01' },
        {},
        { sizeBytes: 20 },
      ]),
    ).toEqual({ count: 3, bytes: 120, withoutSize: 1 });
  });
  it('estima os sem tamanho pela média dos conhecidos', () => {
    expect(displayBytes({ count: 3, bytes: 120, withoutSize: 1 })).toEqual({
      bytes: 180,
      estimated: true,
    });
    expect(displayBytes({ count: 2, bytes: 0, withoutSize: 2 })).toEqual({
      bytes: 0,
      estimated: false,
    });
    expect(displayBytes({ count: 1, bytes: 5, withoutSize: 0 })).toEqual({
      bytes: 5,
      estimated: false,
    });
  });
});
