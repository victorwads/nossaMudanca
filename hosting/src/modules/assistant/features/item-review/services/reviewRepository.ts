import type { BoxForReview, ReviewedItem } from '@nossa-mudanca/app-tools';
import { doc, type Firestore } from 'firebase/firestore';
import { MediaProcessingError } from '../../media-queue/services/mediaFailures';
import { saveReviewedItems } from './saveReviewedItems';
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
      const updates = new Map(plan.updates.map((item) => [item.id, item]));
      const items: ReviewedItem[] = [
        ...candidate.box.items.map((item) => {
          const patch = updates.get(item.id);
          return {
            id: item.id,
            name: patch?.name ?? item.name,
            quantity: patch?.quantity ?? item.quantity,
            description: patch?.description ?? item.description,
          };
        }),
        ...plan.additions,
      ];
      if (!items.length) throw new MediaProcessingError('save');
      await saveReviewedItems(
        db,
        { uid },
        {
          moveId,
          boxCode: candidate.box.code,
          expectedContentChangedAt: candidate.box.expectedContentChangedAt,
          items,
        },
        candidate.box.items.map(({ id }) => id),
        new Date().toISOString(),
        candidate.box.items.length,
        candidate.updatedAt,
        signal,
      );
    },
  };
}
