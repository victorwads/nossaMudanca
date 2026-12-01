import { useEffect, useState } from 'react';
import { requestQueueLeadership, type QueueLease } from '../services/queueLeadership';

/** Queue one request per visible tab. Hidden/frozen tabs relinquish ownership. */
export function useQueueLeadershipLease(scope: string | null) {
  const [owner, setOwner] = useState<{ scope: string; lease: QueueLease } | null>(null);
  useEffect(() => {
    if (!scope || !('locks' in navigator)) return;
    let request: AbortController | undefined;
    const stop = () => {
      request?.abort();
      request = undefined;
      setOwner(null);
    };
    const sync = () => {
      if (document.visibilityState !== 'visible') {
        stop();
        return;
      }
      if (request) return;
      const current = new AbortController();
      request = current;
      void requestQueueLeadership(navigator.locks, current.signal, (lease) =>
        setOwner({ scope, lease }),
      ).catch(() => {
        if (request === current) request = undefined;
      });
    };
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pagehide', stop);
    window.addEventListener('pageshow', sync);
    sync();
    return () => {
      request?.abort();
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pagehide', stop);
      window.removeEventListener('pageshow', sync);
    };
  }, [scope]);
  return owner?.scope === scope && !owner.lease.signal.aborted ? owner.lease : null;
}
