import { REVIEW_FAILURE_CODES, needsUserAction, type ReviewFailure } from './reviewFailure';

export const MAX_REVIEW_ATTEMPTS = 4;
/** The AI finished without saving the box: one more try, then leave it to the user. */
export const MAX_UNSAVED_ATTEMPTS = 2;

export interface ReviewFailureRecord {
  failure: ReviewFailure;
  attempts: number;
  /** null: no automatic retry (waits for the user or for new box content). */
  retryAt: number | null;
  /** Box content version this failure belongs to; a new version discards it. */
  reprocessId: string;
  /** Conversation where the failure happened. */
  conversationId: string | null;
}

/** By box code. */
export type ReviewFailures = Map<string, ReviewFailureRecord>;

export function nextReviewFailure(
  failure: ReviewFailure,
  attempts: number,
  now: number,
  reprocessId: string,
  conversationId: string | null,
): ReviewFailureRecord {
  const limit = failure.code === 'notReviewed' ? MAX_UNSAVED_ATTEMPTS : MAX_REVIEW_ATTEMPTS;
  const final = needsUserAction(failure.code) || attempts >= limit;
  return {
    failure,
    attempts,
    retryAt: final ? null : now + 60_000 * 2 ** (attempts - 1),
    reprocessId,
    conversationId,
  };
}

/** Attempts after a new failure; a manual retry restarts the count for exhausted boxes. */
export function failureAttempts(previous: ReviewFailureRecord | undefined, manual: boolean) {
  return manual && previous?.retryAt === null ? 1 : (previous?.attempts ?? 0) + 1;
}

export function isReviewFailureRecord(value: unknown): value is ReviewFailureRecord {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<ReviewFailureRecord>;
  const failure = record.failure as Partial<ReviewFailure> | undefined;
  return (
    failure?.code !== undefined &&
    REVIEW_FAILURE_CODES.includes(failure.code) &&
    (failure.detail === undefined || typeof failure.detail === 'string') &&
    (failure.status === undefined || typeof failure.status === 'number') &&
    typeof record.attempts === 'number' &&
    Number.isInteger(record.attempts) &&
    record.attempts > 0 &&
    (record.retryAt === null || Number.isFinite(record.retryAt)) &&
    typeof record.reprocessId === 'string' &&
    (record.conversationId === null || typeof record.conversationId === 'string')
  );
}
