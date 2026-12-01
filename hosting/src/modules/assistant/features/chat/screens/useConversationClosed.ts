import { useCallback, useSyncExternalStore } from 'react';
import type { ChatEntry } from '../models/chatEntry';
import {
  isConversationClosed,
  lastAssistantReplyAt,
  watchConversationExpiry,
} from '../models/conversationExpiry';

/** True once the AI's last reply is older than the idle limit. Local timer only, no Firestore reads. */
export function useConversationClosed(entries: readonly ChatEntry[], busy: boolean): boolean {
  const lastReplyAt = lastAssistantReplyAt(entries);
  const subscribe = useCallback(
    (notify: () => void) => watchConversationExpiry(lastReplyAt, notify),
    [lastReplyAt],
  );
  return useSyncExternalStore(subscribe, () => isConversationClosed(entries, busy, Date.now()));
}
