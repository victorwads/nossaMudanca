import { afterEach, describe, expect, it, vi } from 'vitest';
import { inRange, isVisibility, oneOf, readSession, writeSession } from './persist';

const store = new Map<string, string>();
vi.stubGlobal('sessionStorage', {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => store.set(key, value),
});
afterEach(() => store.clear());

describe('viewer session preferences', () => {
  it('round-trips valid values and rejects stale or corrupt ones', () => {
    const quality = oneOf('fast', 'realistic');
    writeSession('home:quality', 'realistic');
    expect(readSession('home:quality', quality)).toBe('realistic');
    writeSession('home:quality', 'ultra');
    expect(readSession('home:quality', quality)).toBeUndefined();
    store.set('ds-scene3d:home:quality', '{broken');
    expect(readSession('home:quality', quality)).toBeUndefined();
  });

  it('validates numbers and visibility objects', () => {
    expect(inRange(1, 2)(1.75)).toBe(true);
    expect(inRange(1, 2)(Number.NaN)).toBe(false);
    expect(isVisibility({ names: true, dimensions: false, areaNames: false })).toBe(true);
    expect(isVisibility({ names: true })).toBe(false);
  });
});
