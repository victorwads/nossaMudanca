import { describe, expect, it } from 'vitest';
import { mediaQueueSettings } from './mediaQueueSettings.viewmodel';

const copy = {
  noMove: 'no move',
  off: 'off',
  paused: 'paused',
  waiting: 'waiting',
  checking: 'checking',
  noProvider: 'no provider',
  scanning: 'scanning',
  processing: 'processing',
  scanError: 'scan error',
  done: 'done',
  failed: () => 'failed',
  exhausted: () => 'exhausted',
  failureItem: () => 'item',
  failureReasons: {},
  progress: () => 'progress',
  pause: 'pause',
  resume: 'resume',
};
const queue = {
  hasMove: true,
  paused: false,
  canControl: true,
  scopeKey: 'k',
  retryNow: () => undefined,
  clearErrors: () => undefined,
  toggle: () => undefined,
  progress: {
    phase: 'done',
    processed: 0,
    total: 0,
    failed: 0,
    exhausted: 0,
    failureItems: [],
    retryAt: null,
  },
} as never;
const unavailable = { state: 'unavailable', reason: 'browser' } as never;
const number = new Intl.NumberFormat('en-US');
const status = (order: string[], ready: boolean, nano: unknown) =>
  mediaQueueSettings(queue, true, { order, ready } as never, nano as never, number, copy)
    .statusLine;

describe('media queue status line', () => {
  it('asks for a provider when none can run', () => {
    expect(status([], false, unavailable)).toBe('no provider');
  });

  it('keeps waiting for Gemini Nano when it is the first provider', () => {
    expect(status(['gemini-nano-local', 'openai'], false, { state: 'downloadable' })).toBe(
      'waiting',
    );
  });

  it('shows the queue state once a provider is ready', () => {
    expect(status(['openai'], true, unavailable)).toBe('done');
  });
});
