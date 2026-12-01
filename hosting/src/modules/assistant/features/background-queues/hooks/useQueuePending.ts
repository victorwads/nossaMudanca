import { useEffect, useState } from 'react';
import { LOCAL_MOVE_ID, useMoves } from '@/modules/moves';
import { getFirebase } from '@/shared/config/firebase';
import type { PendingEntry, QueueSection } from '../models/queuePending';
import { readQueuePending } from '../services/readQueuePending';

const REFRESH_MS = 400;

/**
 * Pending entries of the queue whose popover is open. Loaded from the local replica only while
 * the popover is visible, and refreshed (debounced) when the queue's progress changes.
 */
export function useQueuePending(
  section: QueueSection | null,
  progressKey: string,
  indexedBoxes: readonly string[],
) {
  const moveId = useMoves().current?.id;
  const [state, setState] = useState<{ key: string; entries: PendingEntry[] } | null>(null);
  const scope = section && moveId && moveId !== LOCAL_MOVE_ID ? `${section}:${moveId}` : null;

  useEffect(() => {
    const firebase = getFirebase();
    if (!scope || !section || !moveId || !firebase) return;
    const controller = new AbortController();
    const timer = window.setTimeout(
      () => {
        readQueuePending(section, firebase.db, moveId, controller.signal, indexedBoxes).then(
          (entries) => {
            if (!controller.signal.aborted) setState({ key: scope, entries });
          },
          () => {
            if (!controller.signal.aborted) setState({ key: scope, entries: [] });
          },
        );
      },
      state?.key === scope ? REFRESH_MS : 0,
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
    // The previous result stays on screen while a refresh runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, progressKey, indexedBoxes, section, moveId]);

  const ready = scope !== null && state?.key === scope;
  return { loading: scope !== null && !ready, entries: ready ? state.entries : [] };
}
