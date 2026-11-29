import { describe, expect, it } from 'vitest';
import { formatElapsed } from './elapsedFormat';

const s = (seconds: number) => formatElapsed(seconds * 1000);

describe('formatElapsed', () => {
  it('segundos', () => {
    expect(s(0)).toBe('0s');
    expect(s(1)).toBe('1s');
    expect(s(20)).toBe('20s');
    expect(s(59)).toBe('59s');
    expect(formatElapsed(-5000)).toBe('0s');
  });
  it('minutos e segundos', () => {
    expect(s(60)).toBe('1m');
    expect(s(80)).toBe('1m 20s');
    expect(s(12 * 60 + 5)).toBe('12m 5s');
    expect(s(59 * 60 + 59)).toBe('59m 59s');
  });
  it('horas e dias', () => {
    expect(s(3600)).toBe('1h');
    expect(s(3600 + 5 * 60 + 30)).toBe('1h 5m');
    expect(s(2 * 86400 + 3 * 3600 + 59)).toBe('2d 3h');
    expect(s(86400)).toBe('1d');
  });
});
