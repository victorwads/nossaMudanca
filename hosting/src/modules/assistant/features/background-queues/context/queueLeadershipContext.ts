import { createContext, useContext } from 'react';
import type { QueueLease } from '../services/queueLeadership';

export const QueueLeadershipContext = createContext<QueueLease | null>(null);

export function useQueueLeadership() {
  const lease = useContext(QueueLeadershipContext);
  return lease?.signal.aborted ? null : lease;
}
