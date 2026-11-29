import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSession } from '@/modules/shell';
import { getFirebase } from '@/shared/config/firebase';
import {
  LOCAL_MOVE_ID,
  pickCurrentMove,
  profileNeedsUpdate,
  type MemberProfile,
  type Move,
} from '../models/move';
import { createFirestoreMoveRepository } from '../services/firestoreMoveRepository';
import { lastMoveStorage } from '../services/lastMoveStorage';
import { createLocalMoveRepository } from '../services/localMoveRepository';
import { MoveContext, type MoveContextValue } from './moveContext';

type Load = { status: 'loading' } | { status: 'error' } | { status: 'ready'; moves: Move[] };

/** Estado de fluxo: mudanças do usuário e a mudança atual (lembrada no navegador). */
export function MoveProvider({ children }: { children: ReactNode }) {
  const session = useSession();
  const userId =
    session.status === 'signedIn'
      ? session.user.uid
      : session.status === 'local'
        ? LOCAL_MOVE_ID
        : null;
  const local = session.status === 'local';
  const user = session.status === 'signedIn' ? session.user : null;
  const profile = useMemo<MemberProfile | null>(
    () =>
      user
        ? {
            name: user.displayName ?? user.email ?? '',
            ...(user.photoURL ? { photoURL: user.photoURL } : {}),
          }
        : null,
    [user],
  );
  const repository = useMemo(() => {
    const firebase = getFirebase();
    if (local || !firebase) return createLocalMoveRepository(window.localStorage);
    return userId ? createFirestoreMoveRepository(firebase.db, userId) : null;
  }, [local, userId]);

  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [selectedId, setSelectedId] = useState<string | null>(() => lastMoveStorage.get());

  const fetchMoves = useCallback(
    () =>
      repository
        ?.listMine()
        .then((moves) => {
          setLoad({ status: 'ready', moves });
        })
        .catch(() => {
          setLoad({ status: 'error' });
        }),
    [repository],
  );

  useEffect(() => {
    void fetchMoves();
  }, [fetchMoves]);

  const replaceMove = useCallback((updated: Move) => {
    setLoad((state) =>
      state.status === 'ready'
        ? {
            status: 'ready',
            moves: state.moves.map((item) => (item.id === updated.id ? updated : item)),
          }
        : state,
    );
  }, []);

  const currentMove = load.status === 'ready' ? pickCurrentMove(load.moves, selectedId) : null;

  /** Ao abrir uma mudança, o usuário grava/atualiza o próprio nome e foto. */
  useEffect(() => {
    if (!repository || !currentMove || !user || !profile) return;
    if (!profileNeedsUpdate(currentMove, user.uid, profile)) return;
    repository
      .saveProfile(currentMove.id, user.uid, profile)
      .then(() => {
        replaceMove({
          ...currentMove,
          memberProfiles: { ...currentMove.memberProfiles, [user.uid]: profile },
        });
      })
      .catch(() => undefined);
  }, [repository, currentMove, user, profile, replaceMove]);

  const value = useMemo<MoveContextValue>(() => {
    const moves = load.status === 'ready' ? load.moves : [];
    const current = pickCurrentMove(moves, selectedId);
    const select = (moveId: string) => {
      lastMoveStorage.set(moveId);
      setSelectedId(moveId);
    };
    return {
      status: repository ? load.status : 'loading',
      userId,
      local,
      moves,
      current,
      select,
      create: async (draft) => {
        if (!repository) throw new Error('Sessão indisponível.');
        const move = await repository.create(draft, profile ?? { name: '' });
        setLoad({ status: 'ready', moves: [...moves.filter((item) => item.id !== move.id), move] });
        select(move.id);
        return move;
      },
      updateDetails: async (details) => {
        if (!repository || !current) throw new Error('Nenhuma mudança selecionada.');
        await repository.updateDetails(current.id, details);
        replaceMove({ ...current, ...details });
      },
      addMember: async (uid, name) => {
        if (!repository || !current) throw new Error('Nenhuma mudança selecionada.');
        await repository.addMember(current.id, uid, name);
        replaceMove({
          ...current,
          members: [...current.members, uid],
          memberProfiles: name
            ? { ...current.memberProfiles, [uid]: { name } }
            : current.memberProfiles,
        });
      },
      reload: () => {
        setLoad({ status: 'loading' });
        void fetchMoves();
      },
    };
  }, [load, selectedId, repository, userId, local, fetchMoves, profile, replaceMove]);

  return <MoveContext.Provider value={value}>{children}</MoveContext.Provider>;
}
