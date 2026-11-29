import { describe, expect, it } from 'vitest';
import { crc8, energyFrames, frame, jobFrames } from './pd01';
import { packRaster } from './raster';

describe('protocolo PD01', () => {
  it('monta quadros com cabeçalho, tamanho, CRC e terminador', () => {
    const bytes = frame(0xa4, [0x32]);
    expect([...bytes]).toEqual([0x51, 0x78, 0xa4, 0, 1, 0, 0x32, crc8([0x32]), 0xff]);
  });

  it('abre e fecha o trabalho apenas uma vez para várias etiquetas', () => {
    const row = new Uint8Array(48);
    const labels = jobFrames([[row, row], [row]]);
    expect(labels[0]).toHaveLength(5 + 2);
    expect(labels[1]).toHaveLength(1 + 4);
  });

  it('gera energia 0xAF big-endian e aplica com 0xBE=01', () => {
    const [energy, apply] = energyFrames('high');
    expect([...(energy ?? [])]).toEqual([
      0x51,
      0x78,
      0xaf,
      0,
      2,
      0,
      0xa0,
      0x00,
      crc8([0xa0, 0]),
      0xff,
    ]);
    expect([...(apply ?? [])]).toEqual([0x51, 0x78, 0xbe, 0, 1, 0, 1, crc8([1]), 0xff]);
    expect([...(energyFrames('max')[0] ?? [])].slice(6, 8)).toEqual([0xff, 0xff]);
    expect([...(energyFrames('low')[0] ?? [])].slice(6, 8)).toEqual([0x30, 0x00]);
    expect([...(energyFrames('medium')[0] ?? [])].slice(6, 8)).toEqual([0x60, 0x00]);
  });

  it('envia a energia escolhida antes do início do raster (padrão: alta)', () => {
    const row = new Uint8Array(48);
    const commands = (density?: Parameters<typeof jobFrames>[1]) =>
      (jobFrames([[row]], density)[0] ?? []).map((bytes) => bytes[2]);
    expect(commands()).toEqual([0xa3, 0xa4, 0xaf, 0xbe, 0xa6, 0xa2, 0xbd, 0xa1, 0xa6, 0xa3]);
    expect([...(jobFrames([[row]])[0]?.[2] ?? [])]).toEqual([...(energyFrames('high')[0] ?? [])]);
    expect([...(jobFrames([[row]], 'max')[0]?.[2] ?? [])]).toEqual([
      ...(energyFrames('max')[0] ?? []),
    ]);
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

  it('limiar maior escurece cinzas intermediários', () => {
    const data = new Uint8ClampedArray([170, 170, 170, 255]);
    const bitOf = (threshold: number) => packRaster({ data, width: 1, height: 1 }, threshold)[0];
    expect(bitOf(160)?.some(Boolean)).toBe(false);
    expect(bitOf(192)?.some(Boolean)).toBe(true);
  });
});
