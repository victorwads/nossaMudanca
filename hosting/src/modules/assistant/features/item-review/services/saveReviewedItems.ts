import { syncStamp } from '@/shared/config/firestoreLocalFirst';
import {
  AppToolError,
  isDeleted,
  isMember,
  missingBoxError,
  reviewItemWrites,
  toAiReview,
  validatedReview,
  type ToolContext,
  type ToolInput,
} from '@nossa-mudanca/app-tools';
import {
  arrayUnion,
  collection,
  doc,
  increment,
  runTransaction,
  type Firestore,
} from 'firebase/firestore';

type Input = ToolInput<'boxes_mark_reviewed'>;

/** Use the local replica for candidate IDs, but authorize and validate all writes online. */
export async function saveReviewedItems(
  db: Firestore,
  ctx: ToolContext,
  input: Input,
  itemIds: readonly string[],
  at: string,
  expectedItemCount?: number,
  expectedUpdatedAt?: unknown,
  signal?: AbortSignal,
) {
  const move = doc(db, 'moves', input.moveId);
  const box = doc(move, 'boxes', input.boxCode);
  const collectionRef = collection(box, 'items');
  const refs = [...new Set([...itemIds, ...input.items.flatMap(({ id }) => (id ? [id] : []))])].map(
    (id) => doc(collectionRef, id),
  );
  return runTransaction(db, async (tx) => {
    signal?.throwIfAborted();
    const [member, parent] = await Promise.all([tx.get(move), tx.get(box)]);
    if (!member.exists() || !isMember(member.data(), ctx.uid))
      throw new AppToolError('not_found', 'Mudança não encontrada.');
    const data = parent.data();
    if (!data || isDeleted(data)) throw missingBoxError(input.boxCode, data);
    if (toAiReview(data.aiReview)?.status === 'validated')
      throw new AppToolError('conflict', 'Esta caixa já foi revisada.');
    const aiReview = validatedReview(data.aiReview, input.expectedContentChangedAt, at);
    if (
      (expectedUpdatedAt !== undefined && data.updatedAt !== expectedUpdatedAt) ||
      (expectedItemCount !== undefined && data.itemCount !== expectedItemCount)
    )
      throw new AppToolError('conflict', 'O inventário mudou. Releia a caixa antes de salvar.');
    const live = (await Promise.all(refs.map((ref) => tx.get(ref)))).flatMap((row) =>
      row.exists() && !isDeleted(row.data()) ? [{ id: row.id, data: row.data() }] : [],
    );
    if (typeof data.itemCount === 'number' && live.length !== data.itemCount)
      throw new AppToolError(
        'conflict',
        'A lista de itens mudou. Sincronize a caixa e tente novamente.',
      );
    signal?.throwIfAborted();
    const touch = { updatedAt: at, updatedBy: ctx.uid };
    const changes = reviewItemWrites(input.items, live, () => doc(collectionRef).id, touch);
    for (const row of changes) {
      const target = doc(collectionRef, row.id);
      if (row.kind === 'create') tx.set(target, { ...row.document, ...syncStamp() });
      else tx.update(target, { ...row.document, ...syncStamp() });
    }
    const added = changes.filter(({ kind }) => kind === 'create').length;
    tx.update(box, {
      aiReview,
      ...touch,
      ...syncStamp(),
      contributors: arrayUnion(ctx.uid),
      ...(added ? { itemCount: increment(added) } : {}),
    });
    return { boxCode: input.boxCode, aiReview, items: changes.map(({ item }) => item) };
  });
}
