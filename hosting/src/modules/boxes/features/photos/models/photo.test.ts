import { describe, expect, it } from 'vitest';
import { normalizeDescription, photoExtension, photoStoragePath } from './photo';

describe('fotos', () => {
  it('monta o caminho do Storage conforme o contrato', () => {
    expect(photoStoragePath('m1', { boxCode: 'CX-001' }, 'p1', 'jpg')).toBe(
      'moves/m1/boxes/CX-001/photos/p1.jpg',
    );
    expect(photoStoragePath('m1', { boxCode: 'CX-001', itemId: 'i9' }, 'p2', 'jpg')).toBe(
      'moves/m1/boxes/CX-001/items/i9/photos/p2.jpg',
    );
  });

  it('mantém a extensão do arquivo original', () => {
    expect(photoExtension('IMG_1.HEIC', 'image/heic')).toBe('heic');
    expect(photoExtension('foto.jpeg', 'image/jpeg')).toBe('jpg');
    expect(photoExtension('', 'image/png')).toBe('png');
    expect(photoExtension('blob', '')).toBe('bin');
  });

  it('descrição vazia fica pendente (null)', () => {
    expect(normalizeDescription('  ')).toBeNull();
    expect(normalizeDescription(' Panela  azul ')).toBe('Panela azul');
  });
});
