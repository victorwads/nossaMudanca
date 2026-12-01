import { observeLocalReplica } from '@/shared/config/firestoreLocalFirst';
import type { Firestore } from 'firebase/firestore';

type QueueKind = 'index' | 'photo' | 'audio' | 'review';

export function affectsQueue(path: string, moveId: string, kind: QueueKind) {
  const [root, move, collection, box, child, item, nested, ...extra] = path.split('/');
  if (root !== 'moves' || move !== moveId || extra.length) return false;
  if (kind === 'index' && collection === 'plans' && !box) return true;
  if (collection !== 'boxes') return false;
  if (!box) return true;
  if (kind !== 'photo' && child === 'audios' && !item) return true;
  if (kind === 'audio') return false;
  return (
    (child === 'items' && !item) ||
    (child === 'photos' && !item) ||
    (child === 'items' && Boolean(item) && nested === 'photos')
  );
}

/** Same collection targets for screens and all queues; no new query per wake or observer. */
export function observeQueueReplica(
  db: Firestore,
  moveId: string,
  kind: QueueKind,
  wake: () => void,
) {
  return observeLocalReplica((source, path) => {
    if (db === source && affectsQueue(path, moveId, kind)) wake();
  });
}
