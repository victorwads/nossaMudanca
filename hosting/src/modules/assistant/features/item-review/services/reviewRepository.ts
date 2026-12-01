import { syncStamp } from '@/shared/config/firestoreLocalFirst';
import {
  isDeleted,
  newItem,
  toAiReview,
  toItem,
  validatedReview,
  type BoxForReview,
} from '@nossa-mudanca/app-tools';
import {
  arrayUnion,
  collection,
  doc,
  increment,
  runTransaction,
  type Firestore,
} from 'firebase/firestore';
import { MediaProcessingError } from '../../media-queue/services/mediaFailures';
import { readPendingReviews } from './readPendingReviews';
import type { ReviewPlan } from './reviewPlan';

interface ReviewCandidate {
  path: string;
  reprocessId: string;
  updatedAt: unknown;
  box: BoxForReview;
}

export function createReviewRepository(db: Firestore, moveId: string, uid: string) {
  return {
    async list(signal: AbortSignal) {
      const versions = new Map<string, unknown>();
      const { boxes, complete } = await readPendingReviews(db, moveId, signal, versions);
      return {
        complete,
        items: boxes.map((box): ReviewCandidate => {
          const updatedAt = versions.get(box.code);
          return {
            path: doc(db, 'moves', moveId, 'boxes', box.code).path,
            box,
            updatedAt,
            reprocessId: JSON.stringify([box.expectedContentChangedAt, updatedAt]),
          };
        }),
      };
    },
    async save(candidate: ReviewCandidate, plan: ReviewPlan, signal: AbortSignal) {
      const ref = doc(db, candidate.path);
      const targets = plan.updates.map((update) => doc(ref, 'items', update.id));
      const fresh = plan.additions.map(() => doc(collection(ref, 'items')));
      await runTransaction(db, async (tx) => {
        signal.throwIfAborted();
        const box = (await tx.get(ref)).data();
        if (!box || isDeleted(box) || toAiReview(box.aiReview)?.status === 'validated') return;
        if (box.updatedAt !== candidate.updatedAt) throw new MediaProcessingError('save');
        const snapshots = await Promise.all(targets.map((item) => tx.get(item)));
        signal.throwIfAborted();
        const at = new Date().toISOString();
        const aiReview = validatedReview(box.aiReview, candidate.box.expectedContentChangedAt, at);
        const fields = { updatedAt: at, updatedBy: uid, ...syncStamp() };
        for (const [index, snapshot] of snapshots.entries()) {
          const data = snapshot.data();
          const change = plan.updates[index];
          const before = candidate.box.items.find(({ id }) => id === snapshot.id);
          if (!data || isDeleted(data) || !change || !before)
            throw new MediaProcessingError('save');
          const current = toItem(snapshot.id, data);
          if (
            current.name !== before.name ||
            current.quantity !== before.quantity ||
            current.description !== before.description
          )
            throw new MediaProcessingError('save');
          const { id: _id, ...patch } = change;
          tx.update(snapshot.ref, { ...patch, ...fields });
        }
        for (const [index, row] of fresh.entries()) {
          const addition = plan.additions[index];
          if (!addition) throw new MediaProcessingError('save');
          const { document } = newItem(
            row.id,
            { moveId, boxCode: candidate.box.code, ...addition },
            fields,
          );
          tx.set(row, { ...document, ...syncStamp() });
        }
        tx.update(ref, {
          aiReview,
          ...fields,
          contributors: arrayUnion(uid),
          ...(fresh.length ? { itemCount: increment(fresh.length) } : {}),
        });
      });
    },
  };
}
