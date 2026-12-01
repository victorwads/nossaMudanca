import { doc, runTransaction, type Firestore } from 'firebase/firestore';
import { syncStamp } from '@/shared/config/firestoreLocalFirst';
import { aiTextVersion, isLiveMediaDoc, type MediaResetEntry } from '../models/boxMediaReset';
import { aiReviewPendingFields } from './aiReviewFields';
import { contributionFields } from './contributionFields';
import { clearMediaTextFieldsTogether } from './mediaTextFields';

/** Candidate selection is local. Read only confirmed docs in the transaction to protect concurrent edits. */
export async function resetBoxMediaTexts(
  db: Firestore,
  moveId: string,
  code: string,
  uid: string,
  entries: readonly MediaResetEntry[],
) {
  const box = doc(db, 'moves', moveId, 'boxes', code);
  const at = new Date().toISOString();
  const groupSize = 100;
  let cleared = 0;
  let failed = false;
  for (let i = 0; i < entries.length; i += groupSize) {
    const group = entries.slice(i, i + groupSize);
    try {
      cleared += await runTransaction(db, async (tx) => {
        const owners = [...new Set(group.map(({ ownerPath }) => ownerPath).concat(box.path))];
        const ownerSnapshots = await Promise.all(owners.map((path) => tx.get(doc(db, path))));
        const liveOwners = new Set(
          ownerSnapshots
            .filter((snapshot) => isLiveMediaDoc(snapshot.data()))
            .map((snapshot) => snapshot.ref.path),
        );
        if (!liveOwners.has(box.path)) return 0;
        const active = group.filter(({ ownerPath }) => liveOwners.has(ownerPath));
        const snapshots = await Promise.all(active.map(({ path }) => tx.get(doc(db, path))));
        let count = 0;
        for (const [index, snapshot] of snapshots.entries()) {
          const data = snapshot.data();
          if (!isLiveMediaDoc(data)) continue;
          const fields = (active[index]?.fields ?? []).flatMap((expected) => {
            const actual = aiTextVersion(data, expected.field);
            return actual?.text === expected.text && actual.at === expected.at
              ? [expected.field]
              : [];
          });
          if (!fields.length) continue;
          tx.update(snapshot.ref, clearMediaTextFieldsTogether(fields, at));
          count += fields.length;
        }
        if (count > 0)
          tx.update(box, {
            ...contributionFields(uid, at),
            ...aiReviewPendingFields(),
            ...syncStamp(),
          });
        return count;
      });
    } catch {
      failed = true;
      break;
    }
  }
  return { cleared, failed };
}
