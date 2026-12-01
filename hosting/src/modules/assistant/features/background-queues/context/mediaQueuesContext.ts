import { createContext, useContext } from 'react';
import type { useMediaQueue } from '../../media-queue/hooks/useMediaQueue';
import type { useReviewQueue } from '../../item-review/hooks/useReviewQueue';
import type { NanoStatus } from '../../nano/services/nanoModel';

interface MediaQueues {
  photoQueue: ReturnType<typeof useMediaQueue>;
  audioQueue: ReturnType<typeof useMediaQueue>;
  nanoImage: NanoStatus | null;
  nanoAudio: NanoStatus | null;
  review: ReturnType<typeof useReviewQueue>;
}
export const MediaQueuesContext = createContext<MediaQueues | null>(null);
export function useMediaQueues() {
  const queues = useContext(MediaQueuesContext);
  if (!queues) throw new Error('Missing AI background queues provider');
  return queues;
}
