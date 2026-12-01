import type { ChatEntry } from './chatEntry';

/**
 * A conversation closes this long after the AI's LAST reply (not after it started): the
 * provider's prompt cache expires by then and resuming gets expensive. Change it here only.
 */
export const CONVERSATION_IDLE_LIMIT_MS = 30 * 60 * 1000;
export const CONVERSATION_IDLE_LIMIT_MINUTES = CONVERSATION_IDLE_LIMIT_MS / 60_000;

/** Entry ids embed their creation time (see newEntryId); used for replies saved before `at`. */
function entryIdTime(id: string): number | null {
  const match = /^e([0-9a-z]{8})/.exec(id);
  const time = match?.[1] ? parseInt(match[1], 36) : NaN;
  return Number.isFinite(time) ? time : null;
}

/** When the AI last finished answering, from the saved entries; null if it never answered. */
export function lastAssistantReplyAt(entries: readonly ChatEntry[]): number | null {
  for (let index = entries.length - 1; index >= 0; index--) {
    const entry = entries[index];
    if (entry?.kind !== 'assistant') continue;
    const saved = entry.at ? Date.parse(entry.at) : NaN;
    return Number.isFinite(saved) ? saved : entryIdTime(entry.id);
  }
  return null;
}

/** Closed means: not running a turn, and the last reply is older than the idle limit. */
export function isConversationClosed(
  entries: readonly ChatEntry[],
  busy: boolean,
  now: number,
  limitMs = CONVERSATION_IDLE_LIMIT_MS,
): boolean {
  if (busy) return false;
  const last = lastAssistantReplyAt(entries);
  return last !== null && now - last >= limitMs;
}

/** Calls `onChange` when the conversation becomes closed (timer) or the tab wakes up. */
export function watchConversationExpiry(
  lastReplyAt: number | null,
  onChange: () => void,
  limitMs = CONVERSATION_IDLE_LIMIT_MS,
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const arm = () => {
    if (lastReplyAt === null) return;
    const remaining = lastReplyAt + limitMs - Date.now();
    if (remaining <= 0) return;
    // Timers can wake early or be throttled in background tabs: re-arm until really due.
    timer = setTimeout(
      () => {
        onChange();
        arm();
      },
      Math.min(remaining, 2 ** 31 - 1),
    );
  };
  const wake = () => {
    onChange();
  };
  arm();
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', wake);
  return () => {
    clearTimeout(timer);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', wake);
  };
}
