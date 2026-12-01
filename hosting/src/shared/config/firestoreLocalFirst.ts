import { type Auth } from 'firebase/auth';
import {
  doc,
  documentId,
  getDocFromCache,
  getDocsFromCache,
  onSnapshot,
  queryEqual,
  serverTimestamp,
  query as firestoreQuery,
  where,
  type DocumentReference,
  type DocumentSnapshot,
  type Firestore,
  type Query,
  type QuerySnapshot,
} from 'firebase/firestore';

interface Target {
  query: Query;
  snapshot?: QuerySnapshot;
  error?: unknown;
  stop: () => void;
  subscribers: Set<{ next: (snapshot: QuerySnapshot) => void; error: (error: unknown) => void }>;
}

interface Session {
  targets: Set<Target>;
  auth?: Auth;
  uid?: string | null;
}

const sessions = new WeakMap<Firestore, Session>();

/** Bind the SDK replica to the auth lifecycle (SDK persistence itself is not per user). */
export function bindLocalFirestoreAuth(db: Firestore, auth: Auth) {
  const session = sessionFor(db);
  session.auth = auth;
  auth.onAuthStateChanged(() => sessionFor(db));
}

function sessionFor(db: Firestore): Session {
  let session = sessions.get(db);
  if (!session) {
    session = { targets: new Set() };
    sessions.set(db, session);
  }
  const uid = session.auth?.currentUser?.uid ?? null;
  if (session.uid !== uid) {
    session.uid = uid;
    for (const target of session.targets) {
      target.stop();
      for (const subscriber of target.subscribers)
        subscriber.error(new Error('Firestore session changed'));
    }
    session.targets.clear();
  }
  return session;
}

function targetFor(query: Query): Target {
  const { targets } = sessionFor(query.firestore);
  for (const target of targets) if (queryEqual(target.query, query)) return target;

  const target: Target = { query, stop: () => undefined, subscribers: new Set() };
  targets.add(target);
  target.stop = onSnapshot(
    query,
    { includeMetadataChanges: true },
    (snapshot) => {
      target.snapshot = snapshot;
      for (const subscriber of target.subscribers) subscriber.next(snapshot);
    },
    (error) => {
      target.error = error;
      targets.delete(target);
      for (const subscriber of target.subscribers) subscriber.error(error);
    },
  );
  return target;
}

/** Cache may be shared across accounts. Only show cold cache for a previously authorized scope. */
async function mayShowCached(query: Query, path: string, owner?: string) {
  const { auth, uid } = sessionFor(query.firestore);
  if (!auth) return false;
  if (!uid || (owner && owner !== uid)) return false;
  const [root, id, branch, moveId] = path.split('/');
  if (root === 'moves' && !id) return owner === uid; // caller supplies the membership query
  if (root === 'users' && id !== uid) return false;
  const move = root === 'moves' ? id : branch === 'assistantMoves' ? moveId : undefined;
  if (!move) return root === 'users' && id === uid;
  const data = (
    await getDocFromCache(doc(query.firestore, 'moves', move)).catch(() => null)
  )?.data();
  return (
    auth.currentUser?.uid === uid && Array.isArray(data?.members) && data.members.includes(uid)
  );
}

/** Same listener across routes/queues; cache replays are scoped to this authenticated session. */
export function watchLocalCollection(
  query: Query,
  path: string,
  next: (snapshot: QuerySnapshot) => void,
  error: (error: unknown) => void,
  owner?: string,
): () => void {
  const target = targetFor(query);
  let active = true;
  let confirmed = false;
  const session = sessionFor(query.firestore);
  const subscriber = {
    next(snapshot: QuerySnapshot) {
      if (!snapshot.metadata.fromCache) confirmed = true;
      if (confirmed || (!session.auth && snapshot.metadata.hasPendingWrites)) next(snapshot);
      else
        void mayShowCached(query, path, owner).then((allowed) => {
          if (active && allowed && !confirmed && target.snapshot === snapshot && !target.error)
            next(snapshot);
        });
    },
    error,
  };
  target.subscribers.add(subscriber);
  if (target.snapshot)
    queueMicrotask(() => {
      if (active && target.snapshot && !target.error) subscriber.next(target.snapshot);
    });
  return () => {
    active = false;
    target.subscribers.delete(subscriber);
  };
}

/** Synchronize once, then run every list/filter against IndexedDB, never a server get. */
export async function readLocalCollection(
  query: Query,
  path: string = 'path' in query ? String(query.path) : '',
  options: {
    owner?: string | undefined;
    signal?: AbortSignal | undefined;
    requireCurrent?: boolean;
  } = {},
): Promise<Pick<QuerySnapshot, 'docs' | 'empty' | 'metadata'>> {
  const { owner, signal, requireCurrent } = options;
  signal?.throwIfAborted();
  const session = sessionFor(query.firestore);
  const uid = session.uid;
  const snapshot = await new Promise<QuerySnapshot>((resolve, reject) => {
    const stop = watchLocalCollection(
      query,
      path,
      (value) => {
        // Online, don't interpret a cold empty cache as absence. Offline a partial snapshot is OK.
        if (
          !value.metadata.fromCache ||
          (!requireCurrent && (value.metadata.hasPendingWrites || !navigatorOnline()))
        ) {
          cleanup();
          resolve(value);
        }
      },
      (error) => {
        cleanup();
        reject(error);
      },
      owner,
    );
    const abort = () => {
      cleanup();
      reject(signal?.reason);
    };
    function cleanup() {
      stop();
      signal?.removeEventListener('abort', abort);
    }
    signal?.addEventListener('abort', abort, { once: true });
  });
  const local = await getDocsFromCache(query);
  if (sessionFor(query.firestore).uid !== uid) throw new Error('Firestore session changed');
  // Cache snapshots always say fromCache. Use listener metadata for completeness instead.
  return {
    docs: local.docs,
    empty: local.empty,
    metadata: {
      ...snapshot.metadata,
      // Pending writes may be newer than the observable event replayed when the call started.
      hasPendingWrites: local.metadata.hasPendingWrites,
      isEqual: (other) => snapshot.metadata.isEqual(other),
    },
  };
}

const navigatorOnline = () => typeof navigator === 'undefined' || navigator.onLine;
/** A point lookup reuses the collection target instead of adding a document listener. */
export async function readLocalDocument(
  ref: DocumentReference,
  owner?: string,
): Promise<DocumentSnapshot | undefined> {
  const parent = ref.parent;
  const target =
    parent.path === 'moves' && owner
      ? firestoreQuery(parent, where('members', 'array-contains', owner))
      : parent;
  const snapshot = await readLocalCollection(target, parent.path, { owner });
  return snapshot.docs.find((item) => item.id === ref.id);
}

/** For private records: never open a broad target on a parent with unrelated rules. */
export const documentTarget = (ref: DocumentReference) =>
  firestoreQuery(ref.parent, where(documentId(), '==', ref.id));
/** Monotonic remotely assigned timestamp, separate from the domain updatedAt. */
export const syncStamp = () => ({ syncedAt: serverTimestamp() });
