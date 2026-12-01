import { describe, expect, it } from 'vitest';
import { adapt, logAverageLuminance, targetExposure } from './exposure';

const pixels = (value: number, count = 4) =>
  Array.from({ length: count }, () => [value, value, value, 1]).flat();

describe('auto exposure', () => {
  it('keeps the neutral exposure for the calibrated daytime exterior', () => {
    expect(targetExposure(logAverageLuminance(pixels(0.3)))).toBeCloseTo(1, 2);
  });

  it('closes the pupil in bright scenes and opens it in dark ones, within limits', () => {
    expect(targetExposure(2)).toBeLessThan(1);
    expect(targetExposure(0.02)).toBeGreaterThan(1);
    expect(targetExposure(1e6)).toBeGreaterThanOrEqual(0.3);
    expect(targetExposure(0)).toBeLessThanOrEqual(2);
  });

  it('ignores invalid pixels', () => {
    expect(logAverageLuminance([NaN, 0, 0, 1, ...pixels(0.18, 1)])).toBeCloseTo(0.18, 3);
  });

  it('darkens faster than it brightens', () => {
    const darker = Math.log(adapt(1, 0.5, 0.1)) / Math.log(0.5);
    const brighter = Math.log(adapt(1, 2, 0.1)) / Math.log(2);
    expect(darker).toBeGreaterThan(brighter);
    expect(adapt(1, 2, 10)).toBeLessThanOrEqual(2);
  });
});
