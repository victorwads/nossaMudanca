import { describe, expect, it } from 'vitest';
import { base64ToBytes, bytesToBase64 } from './base64';

describe('base64', () => {
  it('vai e volta, inclusive com arquivos grandes', () => {
    const bytes = Uint8Array.from({ length: 100_000 }, (_, index) => index % 256);
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
    expect(bytesToBase64(new Uint8Array([1, 2, 3]))).toBe('AQID');
  });

  it('recusa base64 inválido', () => {
    expect(base64ToBytes('!!!')).toBeNull();
    expect(base64ToBytes('')).toEqual(new Uint8Array());
  });
});
