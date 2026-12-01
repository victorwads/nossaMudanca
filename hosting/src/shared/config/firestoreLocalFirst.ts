import { type Auth } from 'firebase/auth';
import {
  doc,
  Timestamp,
  documentId,
  getDocFromCache,
  getDocFromServer,
  getDocsFromCache,
  onSnapshot,
  queryEqual,
  serverTimestamp,
  query as firestoreQuery,
  where,
  type DocumentChange,
  type DocumentReference,
  type QueryDocumentSnapshot,
  type DocumentSnapshot,
  type Firestore,
  type Query,
} from 'firebase/firestore';

import {
  afterCursor,
  hasReplica,
  loadCursor,
  saveCursor,
  supportsDelta,
  updateCursor,
  type Cursor,
} from './firestoreCursor';

export interface LocalSnapshot {
  docs: readonly QueryDocumentSnapshot[];
  empty: boolean;
  metadata: { fromCache: boolean; hasPendingWrites: boolean };
  docChanges: () => readonly DocumentChange[];
  /** Null for a complete native target. Only delta needs a baseline allowlist. */
  deltaAt?: number;
}

interface Target {
  query: Query;
  snapshot?: LocalSnapshot;
  error?: unknown;
  stop: () => void;
  subscribers: Set<{ next: (snapshot: LocalSnapshot) => void; error: (error: unknown) => void }>;
}

interface Session {
  targets: Set<Target>;
  auth?: Auth;
  uid?: string | null;
  rollout?: Promise<boolean>;
}

const sessions = new WeakMap<Firestore, Session>();
const BOOTSTRAP_TIMEOUT_MS = 5000;
const FALLBACK_TIMEOUT_MS = 1000;
const bootstrapError = () => new Error('Firestore sync unavailable. Try again.');

/** A backend that never answers must not leave a route or tool pending. */
async function withDeadline<T>(promise: Promise<T>, delay: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(bootstrapError()), delay);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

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
    delete session.rollout;
    for (const target of session.targets) {
      target.stop();
      for (const subscriber of target.subscribers)
        subscriber.error(new Error('Firestore session changed'));
    }
    session.targets.clear();
  }
  return session;
}

const replicaObservers = new Set<(db: Firestore, path: string) => void>();
/** Notify after the shared target has materialized a new view of its local replica. */
export function observeLocalReplica(observer: (db: Firestore, path: string) => void) {
  replicaObservers.add(observer);
  return () => {
    replicaObservers.delete(observer);
  };
}

const observers = new Set<(changes: readonly DocumentChange[]) => void>();
export function observeLocalFirestoreChanges(
  observer: (changes: readonly DocumentChange[]) => void,
) {
  observers.add(observer);
  return () => {
    observers.delete(observer);
  };
}

function targetFor(query: Query, path: string): Target {
  const session = sessionFor(query.firestore);
  const { targets, uid } = session;
  for (const target of targets) if (queryEqual(target.query, query)) return target;

  const target: Target = { query, stop: () => undefined, subscribers: new Set() };
  targets.add(target);
  const lifecycle = { closed: false };
  const isClosed = () => lifecycle.closed;
  let unlisten: (() => void) | undefined;
  let generation = 0;
  target.stop = () => {
    lifecycle.closed = true;
    unlisten?.();
  };
  const onError = (error: unknown) => {
    if (isClosed()) return;
    target.error = error;
    target.stop();
    targets.delete(target);
    for (const subscriber of target.subscribers) subscriber.error(error);
  };
  const scope = JSON.stringify([query.firestore.app.options.projectId, uid, path]);
  let current: Cursor | undefined;
  let lastBoundary: number | undefined;
  let serial = Promise.resolve();
  const listen = (delta?: Cursor) => {
    const index = ++generation;
    const source = delta
      ? firestoreQuery(query, where('syncedAt', '>', afterCursor(delta)))
      : query;
    lastBoundary = delta?.at;
    unlisten?.();
    unlisten = onSnapshot(
      source,
      { includeMetadataChanges: true },
      (snapshot) => {
        serial = serial
          .then(async () => {
            if (isClosed() || index !== generation) return;
            const changes = snapshot.docChanges();
            for (const observer of observers) observer(changes);
            if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites) {
              if (useDelta) {
                current = updateCursor(snapshot.docs, delta ? (current ?? delta) : undefined);
                saveCursor(scope, current);
              }
            }
            const local = delta ? await getDocsFromCache(query) : snapshot;
            if (isClosed() || index !== generation) return;
            if (
              delta &&
              current &&
              !local.metadata.hasPendingWrites &&
              !hasReplica(current, local.docs)
            ) {
              saveCursor(scope);
              current = undefined;
              listen();
              return;
            }
            const ids = delta
              ? new Set([...(current?.ids ?? delta.ids), ...snapshot.docs.map(({ id }) => id)])
              : undefined;
            const docs = local.docs.filter(
              (row) => !ids || ids.has(row.id) || row.metadata.hasPendingWrites,
            );
            const previous = target.snapshot;
            target.snapshot = {
              docs,
              empty: docs.length === 0,
              metadata: snapshot.metadata,
              docChanges: () => changes,
              ...(delta ? { deltaAt: delta.at } : {}),
            };
            for (const subscriber of target.subscribers) subscriber.next(target.snapshot);
            if (
              changes.length ||
              previous?.metadata.fromCache !== snapshot.metadata.fromCache ||
              previous.metadata.hasPendingWrites !== snapshot.metadata.hasPendingWrites
            )
              for (const observer of replicaObservers) observer(query.firestore, path);
            if (
              !snapshot.metadata.fromCache &&
              !snapshot.metadata.hasPendingWrites &&
              current &&
              (lastBoundary === undefined || current.at - lastBoundary > 5 * 60_000)
            )
              listen(current);
          })
          .catch(onError);
      },
      onError,
    );
  };
  let useDelta = false;
  const start = async () => {
    if (uid && supportsDelta(path) && 'path' in query && query.path === path) {
      const enabled = (session.rollout ??= withDeadline(
        getDocFromServer(doc(query.firestore, 'firestoreSync', 'v1')),
        FALLBACK_TIMEOUT_MS,
      ).then(
        (gate) => gate.data()?.ready === true,
        () => false,
      ));
      useDelta = await enabled;
    }
    if (isClosed()) return;
    if (useDelta) {
      const checkpoint = loadCursor(scope);
      if (checkpoint && hasReplica(checkpoint, (await getDocsFromCache(query)).docs))
        current = checkpoint;
    }
    if (!isClosed()) listen(current);
  };
  void start().catch(onError);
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
  const data: { members?: unknown } | undefined = (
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
  next: (snapshot: LocalSnapshot) => void,
  error: (error: unknown) => void,
  owner?: string,
): () => void {
  const target = targetFor(query, path);
  let active = true;
  let confirmed = false;
  const session = sessionFor(query.firestore);
  const subscriber = {
    next(snapshot: LocalSnapshot) {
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
): Promise<LocalSnapshot> {
  const { owner, signal, requireCurrent } = options;
  signal?.throwIfAborted();
  const session = sessionFor(query.firestore);
  const uid = session.uid;
  const snapshot = await new Promise<LocalSnapshot>((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(bootstrapError());
    }, BOOTSTRAP_TIMEOUT_MS);
    let cachedFallback: LocalSnapshot | undefined;
    const softTimer = setTimeout(() => {
      if (!requireCurrent && cachedFallback) {
        cleanup();
        resolve(cachedFallback);
      }
    }, FALLBACK_TIMEOUT_MS);
    const stop = watchLocalCollection(
      query,
      path,
      (value) => {
        if (value.metadata.fromCache && !value.empty) cachedFallback = value;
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
        reject(asError(error));
      },
      owner,
    );
    const abort = () => {
      cleanup();
      reject(asError(signal?.reason));
    };
    function cleanup() {
      clearTimeout(timer);
      clearTimeout(softTimer);
      stop();
      signal?.removeEventListener('abort', abort);
    }
    signal?.addEventListener('abort', abort, { once: true });
  });
  const local = await withDeadline(getDocsFromCache(query), FALLBACK_TIMEOUT_MS).catch(() => null);
  if (sessionFor(query.firestore).uid !== uid) throw new Error('Firestore session changed');
  if (!local) return snapshot;
  const ids = new Set(snapshot.docs.map((row) => row.id));
  const { deltaAt } = snapshot;
  const docs =
    deltaAt === undefined
      ? local.docs
      : local.docs.filter((row) => {
          const at: unknown = row.data().syncedAt;
          return (
            ids.has(row.id) ||
            row.metadata.hasPendingWrites ||
            (at instanceof Timestamp && at.toMillis() >= deltaAt)
          );
        });
  return {
    docs,
    empty: docs.length === 0,
    metadata: {
      fromCache: snapshot.metadata.fromCache,
      hasPendingWrites: local.metadata.hasPendingWrites,
    },
    docChanges: snapshot.docChanges,
    ...(deltaAt === undefined ? {} : { deltaAt }),
  };
}

const asError = (value: unknown): Error =>
  value instanceof Error ? value : new Error('Firestore sync failed');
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
