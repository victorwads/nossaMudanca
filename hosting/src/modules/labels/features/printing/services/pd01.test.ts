import { describe, expect, it } from 'vitest';
import { crc8, frame, jobFrames } from './pd01';
import { packRaster } from './raster';

describe('protocolo PD01', () => {
  it('monta quadros com cabeçalho, tamanho, CRC e terminador', () => {
    const bytes = frame(0xa4, [0x32]);
    expect([...bytes]).toEqual([0x51, 0x78, 0xa4, 0, 1, 0, 0x32, crc8([0x32]), 0xff]);
  });

  it('abre e fecha o trabalho apenas uma vez para várias etiquetas', () => {
    const row = new Uint8Array(48);
    const labels = jobFrames([[row, row], [row]]);
    expect(labels[0]).toHaveLength(3 + 2);
    expect(labels[1]).toHaveLength(1 + 4);
  });
});

describe('packRaster', () => {
  it('converte pixels escuros em bits e centraliza na cabeça de 384 px', () => {
    const width = 8;
    const data = new Uint8ClampedArray(width * 4).fill(255);
    data.set([0, 0, 0, 255], 0);
    const [row] = packRaster({ data, width, height: 1 });
    const offset = (384 - width) / 2;
    expect(row?.[offset >> 3]).toBe(1 << (offset % 8));
  });
});
