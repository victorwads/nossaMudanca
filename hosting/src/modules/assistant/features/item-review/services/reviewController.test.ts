import { describe, expect, it, vi } from 'vitest';
import type { ReviewFailures } from '../models/reviewFailures';
import {
  createReviewController,
  type ReviewQueueState,
  type ReviewRunResult,
} from './reviewController';

function setup(boxes: string[], result: ReviewRunResult, reviewedAfter: boolean) {
  let stored: ReviewFailures = new Map();
  let reviewedNow = false;
  const states: ReviewQueueState[] = [];
  const start = vi.fn((codes: readonly string[]) => ({
    conversationId: `conv-${codes.join('-')}`,
    cancel: vi.fn(),
    done: Promise.resolve(result).then((value) => {
      reviewedNow = reviewedAfter;
      return value;
    }),
  }));
  const controller = createReviewController({
    list: () =>
      Promise.resolve({
        boxes: reviewedNow ? [] : boxes.map((code) => ({ code, signature: 'v1' })),
        complete: true,
      }),
    start,
    failures: {
      load: () => new Map(stored),
      save: (next) => {
        stored = new Map(next);
      },
      saveConversation: vi.fn(),
    },
    canRun: () => true,
    publish: (state) => states.push(state),
    signal: new AbortController().signal,
    debounceMs: 0,
    settleMs: 0,
  });
  return { controller, start, states, failures: () => stored };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('review controller', () => {
  it('starts a review conversation for ready boxes and counts them once reviewed', async () => {
    const { controller, start, states } = setup(
      ['CX-001', 'CX-002'],
      { aborted: false, cancelled: false, answered: true },
      true,
    );
    controller.wake();
    await flush();
    expect(start).toHaveBeenCalledWith(['CX-001', 'CX-002']);
    expect(states.at(-1)).toMatchObject({ reviewed: 2, failures: [] });
    controller.dispose();
  });

  it('records a box the AI did not mark as reviewed and clears it on request', async () => {
    const { controller, failures, states } = setup(
      ['CX-003'],
      { aborted: false, cancelled: false, answered: true },
      false,
    );
    controller.wake();
    await flush();
    expect(failures().get('CX-003')?.failure.code).toBe('notReviewed');
    controller.clear(false);
    expect(failures().size).toBe(0);
    expect(states.at(-1)?.failures).toEqual([]);
    controller.dispose();
  });
});
