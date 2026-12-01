import { isReviewFailureRecord, type ReviewFailures } from '../models/reviewFailures';

const memory = new Map<string, ReviewFailures>();

/** Failed boxes per account and move, on this device. Same persistence rules as the media queues. */
export function createReviewFailureStore(key: string) {
  const storageKey = `nossaMudanca.ai.reviewRunFailures.v1:${key}`;
  const conversationKey = `nossaMudanca.ai.reviewRunConversation.v1:${key}`;
  function save(failures: ReviewFailures) {
    try {
      if (failures.size) window.localStorage.setItem(storageKey, JSON.stringify([...failures]));
      else window.localStorage.removeItem(storageKey);
      memory.delete(storageKey);
    } catch {
      memory.set(storageKey, new Map(failures));
    }
  }
  return {
    storageKey,
    conversationKey,
    load(): ReviewFailures {
      const fallback = memory.get(storageKey);
      if (fallback) return new Map(fallback);
      try {
        const raw: unknown = JSON.parse(window.localStorage.getItem(storageKey) ?? '[]');
        if (!Array.isArray(raw)) return new Map();
        return new Map(
          raw.flatMap((entry: unknown) => {
            const [code, record] = Array.isArray(entry) ? (entry as unknown[]) : [];
            return typeof code === 'string' && isReviewFailureRecord(record)
              ? [[code, record] as const]
              : [];
          }),
        );
      } catch {
        return new Map();
      }
    },
    save,
    clear: () => save(new Map()),
    /** Last conversation started by the review, to link from settings. */
    loadConversation(): string | null {
      try {
        return window.localStorage.getItem(conversationKey);
      } catch {
        return null;
      }
    },
    saveConversation(id: string) {
      try {
        window.localStorage.setItem(conversationKey, id);
      } catch {
        /* The link is a convenience only. */
      }
    },
  };
}

export type ReviewFailureStore = ReturnType<typeof createReviewFailureStore>;
