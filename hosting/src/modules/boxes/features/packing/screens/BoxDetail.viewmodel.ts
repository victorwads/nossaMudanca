import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { useSession } from '@/modules/shell';
import { useCurrentMove, LOCAL_MOVE_ID } from '@/modules/moves';
import { getFirebase } from '@/shared/config/firebase';
import { watchBoxMediaStatus, type BoxMediaSnapshot } from '../services/boxMediaStatusService';
import { mediaResetCounts, type MediaResetEntry } from '../models/boxMediaReset';
import { resetBoxMediaTexts } from '../services/boxMediaResetService';
import { useTranslation } from '@/shared/i18n';
import { childBoxesOf, withContributor, type Box, type BoxPrefix } from '../models/box';
import { boxMarks } from './boxMarks';
import { parentBadge } from './nesting';
import { useBoxesWorkspace } from '../context/boxesWorkspaceContext';
import { useBoxRepository } from '../context/boxRepositoryContext';
import { findItem, type BoxSession } from '../context/boxSession';
import type { BoxRepository } from '../services/boxRepository';
import { packingPaths, type BoxTab } from '../paths';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; box: Box }
  | { status: 'notFound' }
  | { status: 'error' };

const TABS: readonly BoxTab[] = ['detalhes', 'fotos', 'audios', 'itens', 'etiqueta'];

/** Tela da caixa com abas: carrega a caixa uma vez e a compartilha com a aba ativa. */
export function useBoxDetailViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.boxes.packing.detail);
  const { scoped: marksT } = useTranslation((translation) => translation.boxes.packing.marks);
  const { scoped: nestingT } = useTranslation((translation) => translation.boxes.packing.nesting);
  const repository = useBoxRepository();
  const { refreshList, desktop } = useBoxesWorkspace();
  const navigate = useNavigate();
  const userSession = useSession();
  const uid = userSession.status === 'signedIn' ? userSession.user.uid : null;
  const code = useParams().code ?? '';
  const { pathname } = useLocation();
  // O código acompanha o estado: ao navegar para outra caixa, a anterior não aparece.
  const [loaded, setLoaded] = useState<{ code: string; state: LoadState } | null>(null);
  const [boxes, setBoxes] = useState<{ code: string; list: Box[] } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const state: LoadState = loaded?.code === code ? loaded.state : { status: 'loading' };
  const setState = useCallback(
    (update: (current: LoadState) => LoadState) => {
      setLoaded((current) => ({
        code,
        state: update(current?.code === code ? current.state : { status: 'loading' }),
      }));
    },
    [code],
  );

  const fetchBox = useCallback(
    () =>
      repository
        .get(code)
        .then((box) => {
          setState(() => (box ? { status: 'ready', box } : { status: 'notFound' }));
        })
        .catch(() => {
          setState(() => ({ status: 'error' }));
        }),
    [repository, code, setState],
  );

  const fetchBoxes = useCallback(
    () =>
      repository
        .list()
        .then((list) => {
          setBoxes({ code, list });
        })
        .catch(() => {
          setBoxes({ code, list: [] });
        }),
    [repository, code],
  );

  useEffect(() => {
    void fetchBox();
    void fetchBoxes();
  }, [fetchBox, fetchBoxes]);

  function retry() {
    setState(() => ({ status: 'loading' }));
    void fetchBox();
  }

  const box = state.status === 'ready' ? state.box : null;
  const allBoxes = boxes?.code === code ? boxes.list : null;
  const moveId = useCurrentMove().id;
  const boxCode = box?.code;
  const mediaKey = `${uid}:${moveId}:${boxCode}`;
  const [media, setMedia] = useState<{ key: string; snapshot: BoxMediaSnapshot | null } | null>(
    null,
  );
  const [preview, setPreview] = useState<{ key: string; entries: MediaResetEntry[] } | null>(null);
  const [reset, setReset] = useState<{
    key: string;
    busy: boolean;
    revision: number;
    message?: string;
    failed?: boolean;
  } | null>(null);
  const currentMedia = media?.key === mediaKey ? media.snapshot : null;
  const currentPreview = preview?.key === mediaKey ? preview.entries : null;
  const currentReset = reset?.key === mediaKey ? reset : null;
  useEffect(() => {
    if (!uid || moveId === LOCAL_MOVE_ID || !boxCode) return;
    const firebase = getFirebase();
    if (!firebase) return;
    return watchBoxMediaStatus(firebase.db, moveId, boxCode, (_status, snapshot) =>
      setMedia({ key: mediaKey, snapshot }),
    );
  }, [boxCode, mediaKey, moveId, uid]);

  // Link antigo (/boxes/CX-012/...) de caixa com código trocado: o repositório segue renamedTo
  // e a URL passa para o código novo, na mesma aba.
  const redirectTo =
    box && box.code !== code
      ? packingPaths.detail(box.code) + pathname.slice(packingPaths.detail(code).length)
      : null;
  useEffect(() => {
    if (redirectTo) void navigate(redirectTo, { replace: true });
  }, [redirectTo, navigate]);

  async function changeCode(current: Box, prefix: BoxPrefix): Promise<boolean> {
    setSaveError(null);
    try {
      const changed = await repository.changeCode(current, prefix);
      refreshList();
      // Já com a caixa nova carregada: a navegação abaixo não pisca "carregando".
      setLoaded({ code: changed.code, state: { status: 'ready', box: changed } });
      void navigate(packingPaths.tab(changed.code, 'detalhes'), { replace: true });
      return true;
    } catch {
      setSaveError(t.code.changeError);
      return false;
    }
  }

  function commit(changed: Box, persist: (repo: BoxRepository) => Promise<void>) {
    // O repositório grava o uid em contributors (arrayUnion); a tela reflete na hora.
    const next = withContributor(changed, uid);
    setState(() => ({ status: 'ready', box: next }));
    setBoxes(
      (current) =>
        current && {
          ...current,
          list: current.list.map((candidate) => (candidate.code === next.code ? next : candidate)),
        },
    );
    setSaveError(null);
    persist(repository)
      .then(refreshList)
      .catch(() => {
        setSaveError(t.saveError);
      });
  }

  async function confirmResetMedia() {
    const firebase = getFirebase();
    if (!firebase || !uid || !boxCode || !currentPreview?.length || currentReset?.busy) return;
    const total = currentPreview.reduce((sum, item) => sum + item.fields.length, 0);
    const revision = currentReset?.revision ?? 0;
    setReset({ key: mediaKey, busy: true, revision });
    setPreview(null);
    const { cleared, failed } = await resetBoxMediaTexts(
      firebase.db,
      moveId,
      boxCode,
      uid,
      currentPreview,
    );
    setReset({
      key: mediaKey,
      busy: false,
      revision: revision + Number(cleared > 0),
      failed,
      message: failed
        ? t.mediaReset.failed(cleared)
        : cleared === total
          ? t.mediaReset.success(cleared)
          : t.mediaReset.changed(cleared),
    });
    if (cleared > 0) {
      setState((current) =>
        current.status === 'ready'
          ? {
              ...current,
              box: {
                ...current.box,
                aiReviewStatus: 'pending',
                aiReviewChangedAt: new Date().toISOString(),
              },
            }
          : current,
      );
      refreshList();
    }
  }

  async function deleteBox(current: Box) {
    if (!window.confirm(t.confirmDelete(current.code))) return;
    try {
      await repository.remove(current.code);
      refreshList();
      void navigate(packingPaths.list);
    } catch {
      setSaveError(t.saveError);
    }
  }

  const session: BoxSession | null = box && {
    box,
    boxes: allBoxes ?? [],
    replace: (update) => {
      setState((current) =>
        current.status === 'ready' ? { status: 'ready', box: update(current.box) } : current,
      );
    },
    commitBox: (next) => {
      commit(next, (repo) => repo.saveBox(next));
    },
    setLabel: (labeledAt) => {
      const updatedAt = labeledAt ?? new Date().toISOString();
      const saved = repository.setLabel(box, labeledAt);
      setLoaded((current) =>
        current?.code === code && current.state.status === 'ready'
          ? {
              code,
              state: {
                status: 'ready',
                box: withContributor(
                  { ...current.state.box, labeledAt: labeledAt ?? undefined, updatedAt },
                  uid,
                ),
              },
            }
          : current,
      );
      refreshList();
      void saved.then(refreshList).catch(() => {
        setSaveError(t.saveError);
        void fetchBox();
      });
    },
    commitItem: (next, itemId) => {
      const item = findItem(next, itemId);
      if (item) commit(next, (repo) => repo.saveItem(next, item));
    },
    commitRemoval: (next, itemId) => {
      commit(next, (repo) => repo.removeItem(next, itemId));
    },
    deleteBox: () => void deleteBox(box),
    previewCode: (prefix) => repository.previewCode(prefix),
    changeCode: (prefix) => changeCode(box, prefix),
  };

  return {
    t,
    nestingT,
    status: state.status,
    code,
    session,
    /** Título "{código} - {nome}"; sem nome, só o código. */
    name: box?.name ?? '',
    marks: box ? boxMarks(box, marksT, currentMedia?.status) : [],
    mediaReset: {
      available: Boolean(currentMedia?.resetEntries.length),
      busy: currentReset?.busy ?? false,
      message: currentReset?.message,
      failed: currentReset?.failed,
      outletRevision: pathname.startsWith(packingPaths.tab(code, 'detalhes'))
        ? 0
        : (currentReset?.revision ?? 0),
      counts: currentPreview ? mediaResetCounts(currentPreview) : null,
      open: () => {
        if (currentMedia?.resetEntries.length)
          setPreview({ key: mediaKey, entries: currentMedia.resetEntries });
      },
      dismiss: () => setPreview(null),
      confirm: () => void confirmResetMedia(),
    },
    /** "dentro de CX-00N", com link para a caixa mãe. */
    parent: box ? parentBadge(box, allBoxes, nestingT) : null,
    /** Caixas que estão dentro desta. */
    children: (allBoxes ? childBoxesOf(code, allBoxes) : []).map((child) => ({
      code: child.code,
      label: nestingT.option(child.code, child.name),
      to: packingPaths.detail(child.code),
    })),
    backTo: packingPaths.list,
    embedded: desktop,
    retry,
    saveError,
    tabs: TABS.map((tab) => ({ id: tab, to: packingPaths.tab(code, tab), label: t.tabs[tab] })),
  };
}
