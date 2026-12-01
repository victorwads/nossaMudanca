import { classifyReviewError, type ReviewFailure } from '../models/reviewFailure';
import { failureAttempts, nextReviewFailure, type ReviewFailures } from '../models/reviewFailures';
import { eligibleBoxes, nextRetryAt, type ReadyBox } from '../models/reviewPlanner';

export interface ReviewRunResult {
  /** The conversation was stopped (tab left, provider changed, user pressed stop). */
  aborted: boolean;
  /** The run was stopped by this controller, so it is not a failure to report. */
  cancelled: boolean;
  answered: boolean;
  error?: unknown;
}

export interface ReviewRun {
  conversationId: string;
  done: Promise<ReviewRunResult>;
  cancel: () => void;
}

export interface ReviewFailureView {
  code: string;
  failure: ReviewFailure;
  attempts: number;
  retryAt: number | null;
  conversationId: string | null;
}

export interface ReviewQueueState {
  phase: 'idle' | 'running' | 'scanError';
  /** Ready boxes still waiting for a review, running ones included. */
  pending: number;
  /** Boxes reviewed since this tab started the queue. */
  reviewed: number;
  running: { conversationId: string; codes: string[] }[];
  failures: ReviewFailureView[];
  retryAt: number | null;
  lastConversationId: string | null;
}

export function failureViews(failures: ReviewFailures): ReviewFailureView[] {
  return [...failures].map(([code, record]) => ({
    code,
    failure: record.failure,
    attempts: record.attempts,
    retryAt: record.retryAt,
    conversationId: record.conversationId,
  }));
}

export const EMPTY_REVIEW_STATE: ReviewQueueState = {
  phase: 'idle',
  pending: 0,
  reviewed: 0,
  running: [],
  failures: [],
  retryAt: null,
  lastConversationId: null,
};

export interface ReviewControllerDeps {
  /** Ready boxes from the local replica. Boxes are only trusted when complete is true. */
  list: (signal: AbortSignal) => Promise<{ boxes: ReadyBox[]; complete: boolean }>;
  /** Starts one conversation for these boxes; null when it cannot start. */
  start: (codes: readonly string[]) => ReviewRun | null;
  failures: {
    load: () => ReviewFailures;
    save: (failures: ReviewFailures) => void;
    saveConversation: (id: string) => void;
  };
  /** Enabled, online, not paused and with a usable provider. */
  canRun: () => boolean;
  publish: (state: ReviewQueueState) => void;
  signal: AbortSignal;
  initialConversationId?: string | null;
  now?: () => number;
  maxConcurrent?: number;
  batchSize?: number;
  debounceMs?: number;
  /** Local replica lag after the tool wrote the review. */
  settleMs?: number;
}

/**
 * Starts review conversations when the local replica shows boxes ready for review. Several can
 * run at the same time, each on its own boxes, so no box is ever in two conversations.
 */
export function createReviewController(deps: ReviewControllerDeps) {
  const now = deps.now ?? Date.now;
  const maxConcurrent = deps.maxConcurrent ?? 2;
  const batchSize = deps.batchSize ?? 3;
  const debounceMs = deps.debounceMs ?? 1200;
  const settleMs = deps.settleMs ?? 1500;
  const { signal } = deps;
  const active = new Map<string, { codes: string[]; run: ReviewRun }>();
  let reviewed = 0;
  let pending = 0;
  let phase: ReviewQueueState['phase'] = 'idle';
  let lastConversationId = deps.initialConversationId ?? null;
  let retryAt: number | null = null;
  let dirty = false;
  let manual = false;
  let evaluating = false;
  let debounce: ReturnType<typeof setTimeout> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const view = (): ReviewQueueState => ({
    phase: active.size ? 'running' : phase,
    pending,
    reviewed,
    running: [...active].map(([conversationId, { codes }]) => ({ conversationId, codes })),
    failures: failureViews(deps.failures.load()),
    retryAt,
    lastConversationId,
  });
  const publish = () => {
    if (!signal.aborted) deps.publish(view());
  };
  const running = () => new Set([...active.values()].flatMap(({ codes }) => codes));

  function wake(retryNow = false) {
    if (signal.aborted) return;
    dirty = true;
    manual ||= retryNow;
    clearTimeout(debounce);
    debounce = setTimeout(() => void run(), retryNow ? 0 : debounceMs);
  }

  async function run() {
    if (!dirty || evaluating || signal.aborted) return;
    evaluating = true;
    clearTimeout(timer);
    const retryNow = manual;
    dirty = false;
    manual = false;
    try {
      await evaluate(retryNow);
    } catch {
      // The signal can abort while evaluate() awaits.
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (!signal.aborted) {
        phase = 'scanError';
        publish();
      }
    } finally {
      evaluating = false;
      // wake() can set dirty again while evaluate() awaits.
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (dirty) wake();
    }
  }

  async function evaluate(retryNow: boolean) {
    const { boxes, complete } = await deps.list(signal);
    signal.throwIfAborted();
    phase = 'idle';
    const failures = deps.failures.load();
    const byCode = new Map(boxes.map((box) => [box.code, box]));
    let pruned = false;
    // An incomplete replica can hide boxes: keep failures until it is current.
    if (complete)
      for (const [code, record] of failures) {
        const box = byCode.get(code);
        if (box?.signature !== record.reprocessId) pruned = failures.delete(code) || pruned;
      }
    if (pruned) deps.failures.save(failures);
    pending = boxes.length;
    retryAt = nextRetryAt(boxes, failures);
    if (!deps.canRun()) {
      publish();
      return;
    }
    const eligible = eligibleBoxes(boxes, failures, running(), now(), retryNow);
    while (active.size < maxConcurrent && eligible.length) {
      launch(
        eligible.splice(0, batchSize).map(({ code }) => code),
        retryNow,
      );
    }
    if (retryAt !== null) timer = setTimeout(() => wake(), Math.max(1000, retryAt - now()));
    publish();
  }

  function launch(codes: string[], manualRetry: boolean) {
    const run = deps.start(codes);
    if (!run) return;
    active.set(run.conversationId, { codes, run });
    lastConversationId = run.conversationId;
    deps.failures.saveConversation(run.conversationId);
    void run.done.then(
      (result) => finish(run.conversationId, codes, result, manualRetry),
      () =>
        finish(
          run.conversationId,
          codes,
          { aborted: true, cancelled: false, answered: false },
          manualRetry,
        ),
    );
  }

  async function finish(
    conversationId: string,
    codes: string[],
    result: ReviewRunResult,
    manualRetry: boolean,
  ) {
    try {
      if (signal.aborted || result.cancelled) return;
      let after = await deps.list(signal);
      // The review was just written: give the replica a moment before judging the box.
      if (
        after.complete &&
        !result.error &&
        codes.some((code) => after.boxes.some((b) => b.code === code))
      ) {
        await new Promise((resolve) => setTimeout(resolve, settleMs));
        after = await deps.list(signal);
      }
      // The signal can abort while the replica is read again.
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (signal.aborted || !after.complete) return;
      const failures = deps.failures.load();
      for (const code of codes) {
        const box = after.boxes.find((candidate) => candidate.code === code);
        if (!box) {
          failures.delete(code);
          reviewed += 1;
          continue;
        }
        const failure: ReviewFailure = result.error
          ? classifyReviewError(result.error)
          : result.aborted
            ? { code: 'stopped' }
            : { code: 'notReviewed' };
        failures.set(
          code,
          nextReviewFailure(
            failure,
            failureAttempts(failures.get(code), manualRetry),
            now(),
            box.signature,
            conversationId,
          ),
        );
      }
      deps.failures.save(failures);
    } catch {
      /* The next replica event evaluates again. */
    } finally {
      active.delete(conversationId);
      publish();
      wake();
    }
  }

  return {
    wake,
    state: view,
    /** Forget failures; with retry, start them again right away. */
    clear(retryNow: boolean) {
      deps.failures.save(new Map());
      if (retryNow) wake(true);
      else publish();
    },
    /** Stop every running conversation without recording a failure (pause, tab left). */
    cancelAll() {
      for (const { run } of active.values()) run.cancel();
    },
    dispose() {
      clearTimeout(debounce);
      clearTimeout(timer);
      for (const { run } of active.values()) run.cancel();
    },
  };
}
