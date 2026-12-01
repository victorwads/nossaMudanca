import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import type { Firestore } from 'firebase/firestore';
import { emptyConversation, type Conversation } from '../models/chatEntry';
import { chatPaths } from '../paths';
import { createChatHistoryStore } from '../services/chatHistoryStore';
import type { ConversationSummary } from '../services/conversationRecords';
import { createConversationRepository } from '../services/conversationRepository';

const legacy = typeof indexedDB === 'undefined' ? null : createChatHistoryStore();
type HistoryState = 'ready' | 'missing' | 'error';
interface Loaded {
  key: string;
  conversation: Conversation | null;
  state: HistoryState;
}

export function useConversationHistory(
  db: Firestore | undefined,
  uid: string | null,
  moveId: string | null,
) {
  const { conversationId: routeId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const repository = useMemo(
    () => (db && uid && moveId ? createConversationRepository(db, uid, moveId) : null),
    [db, uid, moveId],
  );
  // Um rascunho da rota inicial só vira documento no primeiro envio; o botão cria de imediato.
  const draftId = useMemo(
    () => (location.key && repository ? repository.newId() : undefined),
    [repository, location.key],
  );
  const activeId = routeId ?? draftId;
  const key = uid && moveId && activeId ? JSON.stringify([uid, moveId, activeId]) : null;
  const [snapshot, setSnapshot] = useState<{
    repository: typeof repository;
    items: ConversationSummary[];
    cached: boolean;
    pending: boolean;
  }>();
  const [failedRepository, setFailedRepository] = useState<typeof repository>(null);
  const [loaded, setLoaded] = useState<Loaded>();
  const [failedScope, setFailedScope] = useState<typeof repository>(null);
  const [retry, setRetry] = useState(0);
  const optimisticKey = useRef<string | null>(null);

  useEffect(() => {
    if (!repository) return;
    let active = true;
    let migrationStarted = false;
    const unsubscribe = repository.watchList(
      (items, cached, pending) => {
        setSnapshot({ repository, items, cached, pending });
        setFailedRepository(null);
        if (!cached && legacy && !migrationStarted) {
          migrationStarted = true;
          void repository
            .migrate(legacy)
            .then(() => {
              if (active) setFailedScope((scope) => (scope === repository ? null : scope));
            })
            .catch((error: unknown) => {
              console.error('assistant-history migration', error);
              if (active) setFailedScope(repository);
            });
        }
      },
      (error) => {
        console.error('assistant-history list', error);
        setFailedRepository(repository);
      },
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [repository, retry]);

  useEffect(() => {
    if (!repository || !key || !routeId) return;
    if (optimisticKey.current === key) {
      // A atualização local já ocorreu antes da navegação.
      return () => {
        optimisticKey.current = null;
      };
    }
    let active = true;
    void repository
      .load(routeId)
      .then((conversation) => {
        if (active) setLoaded({ key, conversation, state: conversation ? 'ready' : 'missing' });
      })
      .catch((error: unknown) => {
        console.error('assistant-history load', error);
        if (active) setLoaded({ key, conversation: null, state: 'error' });
      });
    return () => {
      active = false;
    };
  }, [key, repository, routeId, retry]);

  const current = loaded?.key === key ? loaded : null;
  const draftConversation = useMemo(
    () =>
      !routeId && uid && moveId && activeId
        ? { ...emptyConversation(uid, moveId, new Date().toISOString()), key: activeId }
        : null,
    [routeId, uid, moveId, activeId],
  );
  const list = snapshot?.repository === repository ? snapshot : null;
  const listError = repository !== null && failedRepository === repository;
  const currentState = current?.state;
  const conversation =
    currentState === 'missing' ? null : (current?.conversation ?? draftConversation);

  const track = useCallback(
    (writing: Promise<void>) => {
      void writing
        .then(() => {
          setFailedScope((scope) => (scope === repository ? null : scope));
        })
        .catch((error: unknown) => {
          console.error('assistant-history write', error);
          setFailedScope(repository);
        });
    },
    [repository],
  );

  const update = useCallback((scopeKey: string, next: Conversation) => {
    setLoaded({ key: scopeKey, conversation: next, state: 'ready' });
  }, []);

  const openSaved = useCallback(
    (scopeKey: string, next: Conversation) => {
      optimisticKey.current = scopeKey;
      update(scopeKey, next);
      void navigate(chatPaths.conversation(next.key));
    },
    [navigate, update],
  );

  const create = useCallback(() => {
    if (!repository || !uid || !moveId) return;
    const id = repository.newId();
    track(repository.create(id));
    openSaved(JSON.stringify([uid, moveId, id]), {
      ...emptyConversation(uid, moveId, new Date().toISOString()),
      key: id,
    });
  }, [repository, uid, moveId, openSaved, track]);

  return {
    key,
    routeId,
    repository,
    conversation,
    currentState,
    update,
    openSaved,
    create,
    track,
    loading: !!routeId && !currentState,
    items: list?.items ?? [],
    listLoading: list == null && !listError,
    listError,
    cached: list?.cached ?? false,
    pending: list?.pending ?? false,
    writeError: repository !== null && failedScope === repository,
    reload: () => setRetry((already) => already + 1),
    open: (id: string) => {
      void navigate(chatPaths.conversation(id));
    },
    rename: (id: string, title: string) => {
      if (repository) track(repository.rename(id, title));
    },
    remove: (id: string) => {
      if (!repository) return;
      track(repository.remove(id));
      if (routeId === id) void navigate(chatPaths.home, { replace: true });
    },
  };
}
