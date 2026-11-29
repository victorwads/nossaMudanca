import { describe, expect, it } from 'vitest';
import { MOVING_BOX_LAYOUT } from '../models/label';
import { portraitPrintCss } from './browserPrint';
import { labelScale, packRaster, rotateClockwise } from './raster';

const px = (value: number) => [value, value, value, 255];

describe('rotação da etiqueta', () => {
  it('gira 90° no sentido horário invertendo largura e altura', () => {
    // 3 × 2: linha 0 = a b c, linha 1 = d e f  →  2 × 3: d a / e b / f c
    const [a, b, c, d, e, f] = [10, 20, 30, 40, 50, 60];
    const image = { data: [a, b, c, d, e, f].flatMap(px), width: 3, height: 2 };
    const rotated = rotateClockwise(image);
    expect([rotated.width, rotated.height]).toEqual([2, 3]);
    const reds = Array.from(rotated.data).filter((_, index) => index % 4 === 0);
    expect(reds).toEqual([d, a, e, b, f, c]);
  });

  it('em pé, o lado curto ocupa os 384 px do cabeçote; deitada, cabe em 384 px', () => {
    const { width, height } = MOVING_BOX_LAYOUT;
    expect(Math.round(height * labelScale('portrait'))).toBe(384);
    expect(Math.round(width * labelScale('portrait'))).toBeGreaterThan(600);
    expect(Math.round(width * labelScale('landscape'))).toBeLessThanOrEqual(384);
  });

  it('gera linhas da PD01 com a etiqueta girada (ponto do canto inferior esquerdo vai ao topo)', () => {
    const width = 4;
    const height = 2;
    const data = Array.from({ length: width * height }, (_, index) =>
      px(index === 4 ? 0 : 255),
    ).flat();
    const rows = packRaster(rotateClockwise({ data, width, height }));
    expect(rows).toHaveLength(width);
    const offset = (384 - height) / 2;
    expect(rows[0]?.[offset >> 3]).toBe(1 << (offset % 8));
    expect(rows.slice(1).every((row) => row.every((byte) => byte === 0))).toBe(true);
  });

  it('CSS em pé usa página 34 × 58 mm e gira o conteúdo', () => {
    const css = portraitPrintCss();
    expect(css).toContain('size: 34mm 58mm');
    expect(css).toContain('rotate(90deg)');
  });
});
