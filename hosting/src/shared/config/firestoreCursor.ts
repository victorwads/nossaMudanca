import { Timestamp, type QueryDocumentSnapshot } from 'firebase/firestore';

const PREFIX = 'nossaMudanca.firestore.replicas.v1:';
const OVERLAP_MS = 1000;

export interface Cursor {
  /** A server-assigned timestamp in ms, truncated only towards the past. */
  at: number;
  /** All server-confirmed IDs, including tombstones; absence from cache forces bootstrap. */
  ids: string[];
}

export function loadCursor(scope: string): Cursor | undefined {
  try {
    const saved = localStorage.getItem(PREFIX + scope);
    if (!saved) return;
    const data = JSON.parse(saved) as Partial<Cursor> | null;
    if (
      typeof data?.at === 'number' &&
      Number.isSafeInteger(data.at) &&
      data.at > OVERLAP_MS &&
      Array.isArray(data.ids) &&
      data.ids.every((id) => typeof id === 'string')
    )
      return { at: data.at, ids: data.ids };
  } catch {
    /* Unavailable storage means a full, safe bootstrap. */
  }
  return undefined;
}

export function saveCursor(scope: string, cursor?: Cursor) {
  try {
    if (cursor) localStorage.setItem(PREFIX + scope, JSON.stringify(cursor));
    else localStorage.removeItem(PREFIX + scope);
  } catch {
    /* Cache eviction and quota errors are handled before the next subscription. */
  }
}

export const afterCursor = (cursor: Cursor) => Timestamp.fromMillis(cursor.at - OVERLAP_MS);

export function updateCursor(
  rows: readonly QueryDocumentSnapshot[],
  previous?: Cursor,
): Cursor | undefined {
  const ids = new Set(previous?.ids);
  let at = previous?.at ?? 0;
  for (const row of rows) {
    const stamp: unknown = row.data().syncedAt;
    if (!(stamp instanceof Timestamp)) return undefined;
    at = Math.max(at, Math.floor(stamp.toMillis()));
    ids.add(row.id);
  }
  return at > OVERLAP_MS ? { at, ids: [...ids] } : undefined;
}

export function hasReplica(
  cursor: Cursor | undefined,
  rows: readonly QueryDocumentSnapshot[],
): cursor is Cursor {
  if (!cursor) return false;
  const ids = new Set(
    rows.filter((row) => row.data().syncedAt instanceof Timestamp).map((row) => row.id),
  );
  return cursor.ids.every((id) => ids.has(id));
}

/** Only unfiltered, path-scoped collections with enforced tombstones are eligible. */
export const supportsDelta = (path: string) =>
  /^moves\/[^/]+\/(?:boxes(?:\/[^/]+\/(?:items(?:\/[^/]+\/photos)?|photos|audios))?|plans|models|embeddings)$/.test(
    path,
  ) ||
  /^users\/[^/]+\/(?:aiUsage|assistantMoves\/[^/]+\/conversations(?:\/[^/]+\/records)?)$/.test(
    path,
  );
