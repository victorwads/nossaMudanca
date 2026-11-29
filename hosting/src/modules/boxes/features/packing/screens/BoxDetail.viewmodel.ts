import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useTranslation } from '@/shared/i18n';
import type { Box } from '../models/box';
import { aiReviewMark } from './aiReviewMark';
import { useBoxRepository } from '../context/boxRepositoryContext';
import { findItem, type BoxSession } from '../context/boxSession';
import type { BoxRepository } from '../services/boxRepository';
import { packingPaths, type BoxTab } from '../paths';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; box: Box }
  | { status: 'notFound' }
  | { status: 'error' };

const TABS: readonly BoxTab[] = ['itens', 'fotos', 'audios', 'detalhes', 'etiqueta'];

/** Tela da caixa com abas: carrega a caixa uma vez e a compartilha com a aba ativa. */
export function useBoxDetailViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.boxes.packing.detail);
  const { scoped: aiReviewT } = useTranslation((translation) => translation.boxes.packing.aiReview);
  const repository = useBoxRepository();
  const navigate = useNavigate();
  const code = useParams().code ?? '';
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [saveError, setSaveError] = useState<string | null>(null);

  const fetchBox = useCallback(
    () =>
      repository
        .get(code)
        .then((box) => {
          setState(box ? { status: 'ready', box } : { status: 'notFound' });
        })
        .catch(() => {
          setState({ status: 'error' });
        }),
    [repository, code],
  );

  useEffect(() => {
    void fetchBox();
  }, [fetchBox]);

  function retry() {
    setState({ status: 'loading' });
    void fetchBox();
  }

  const box = state.status === 'ready' ? state.box : null;

  function commit(next: Box, persist: (repo: BoxRepository) => Promise<void>) {
    setState({ status: 'ready', box: next });
    setSaveError(null);
    persist(repository).catch(() => {
      setSaveError(t.saveError);
    });
  }

  async function deleteBox(current: Box) {
    if (!window.confirm(t.confirmDelete(current.code))) return;
    try {
      await repository.remove(current.code);
      void navigate(packingPaths.list);
    } catch {
      setSaveError(t.saveError);
    }
  }

  const session: BoxSession | null = box && {
    box,
    replace: (update) => {
      setState((current) =>
        current.status === 'ready' ? { status: 'ready', box: update(current.box) } : current,
      );
    },
    commitBox: (next) => {
      commit(next, (repo) => repo.saveBox(next));
    },
    commitItem: (next, itemId) => {
      const item = findItem(next, itemId);
      if (item) commit(next, (repo) => repo.saveItem(next, item));
    },
    commitRemoval: (next, itemId) => {
      commit(next, (repo) => repo.removeItem(next, itemId));
    },
    deleteBox: () => void deleteBox(box),
  };

  return {
    t,
    status: state.status,
    code,
    session,
    /** Título "{código} - {nome}"; sem nome, só o código. */
    name: box?.name ?? '',
    aiReview: box ? aiReviewMark(box, aiReviewT) : null,
    backTo: packingPaths.list,
    retry,
    saveError,
    tabs: TABS.map((tab) => ({ id: tab, to: packingPaths.tab(code, tab), label: t.tabs[tab] })),
  };
}
