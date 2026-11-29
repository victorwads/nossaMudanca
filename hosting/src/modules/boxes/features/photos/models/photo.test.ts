import { describe, expect, it } from 'vitest';
import { fitWithin, normalizeDescription, photoStoragePath } from './photo';

describe('fotos', () => {
  it('monta o caminho do Storage conforme o contrato', () => {
    expect(photoStoragePath('m1', { boxCode: 'CX-001' }, 'p1', 'jpg')).toBe(
      'moves/m1/boxes/CX-001/photos/p1.jpg',
    );
    expect(photoStoragePath('m1', { boxCode: 'CX-001', itemId: 'i9' }, 'p2', 'jpg')).toBe(
      'moves/m1/boxes/CX-001/items/i9/photos/p2.jpg',
    );
  });

  it('reduz o lado maior sem ampliar', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(1080, 1920, 1600)).toEqual({ width: 900, height: 1600 });
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });

  it('descrição vazia fica pendente (null)', () => {
    expect(normalizeDescription('  ')).toBeNull();
    expect(normalizeDescription(' Panela  azul ')).toBe('Panela azul');
  });
});
