import { afterEach, describe, expect, it, vi } from 'vitest';
import { ELAPSED_TICK_MS, activeClockTimers, clockNow, subscribeClock } from './elapsedClock';

describe('relógio compartilhado', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('usa um único timer para vários inscritos e para quando não há nenhum', () => {
    vi.useFakeTimers();
    const first = vi.fn();
    const second = vi.fn();
    const offFirst = subscribeClock(first);
    const offSecond = subscribeClock(second);
    expect(activeClockTimers()).toBe(1);
    const before = clockNow();
    vi.advanceTimersByTime(ELAPSED_TICK_MS);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(clockNow()).toBeGreaterThan(before);
    offFirst();
    expect(activeClockTimers()).toBe(1);
    offSecond();
    expect(activeClockTimers()).toBe(0);
  });
});
