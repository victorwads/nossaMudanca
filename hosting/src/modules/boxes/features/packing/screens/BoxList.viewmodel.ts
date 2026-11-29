import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useSession } from '@/modules/shell';
import { useTranslation } from '@/shared/i18n';
import {
  inBoxScope,
  matchesBoxQuery,
  totalUnits,
  type Box,
  type BoxPrefix,
  type BoxScope,
} from '../models/box';
import { boxScopeStorage } from '../services/boxScopeStorage';
import { boxMarks, emptyBoxMark } from './boxMarks';
import { parentBadge } from './nesting';
import { useBoxRepository } from '../context/boxRepositoryContext';
import { packingPaths } from '../paths';

type LoadState = { status: 'loading' } | { status: 'ready'; boxes: Box[] } | { status: 'error' };

export function useBoxListViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.boxes.packing.list);
  const { scoped: marksT } = useTranslation((translation) => translation.boxes.packing.marks);
  const { scoped: nestingT } = useTranslation((translation) => translation.boxes.packing.nesting);
  const repository = useBoxRepository();
  const navigate = useNavigate();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const session = useSession();
  const uid = session.status === 'signedIn' ? session.user.uid : null;
  const [query, setQuery] = useState('');
  const [scope, setScopeState] = useState<BoxScope>(() => boxScopeStorage.get());
  // Sem usuário (mudança local), não há "minhas": mostra todas.
  const activeScope: BoxScope = uid ? scope : 'all';
  const setScope = (next: BoxScope) => {
    setScopeState(next);
    boxScopeStorage.set(next);
  };
  const [creating, setCreating] = useState(false);
  /** Opção secundária aberta: criar caixa do carro (CR) ou interna (CI). */
  const [otherOpen, setOtherOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchBoxes = useCallback(
    () =>
      repository
        .list()
        .then((boxes) => {
          setState({ status: 'ready', boxes });
        })
        .catch(() => {
          setState({ status: 'error' });
        }),
    [repository],
  );

  useEffect(() => {
    void fetchBoxes();
  }, [fetchBoxes]);

  function retry() {
    setState({ status: 'loading' });
    void fetchBoxes();
  }

  const boxes = useMemo(() => (state.status === 'ready' ? state.boxes : []), [state]);
  // A ordem vem do repositório (sortBoxes); filtro e busca só recortam a lista.
  const visible = useMemo(
    () => boxes.filter((box) => inBoxScope(box, activeScope, uid) && matchesBoxQuery(box, query)),
    [boxes, activeScope, uid, query],
  );

  async function createBox(prefix: BoxPrefix = 'CX') {
    setCreating(true);
    setError(null);
    try {
      const box = await repository.create(null, prefix);
      void navigate(packingPaths.tab(box.code, 'detalhes'));
    } catch {
      setError(t.createError);
      setCreating(false);
    }
  }

  return {
    t,
    status: state.status,
    total: boxes.length,
    printBatchTo: packingPaths.batchLabels,
    scope: uid
      ? {
          label: t.scopeLabel,
          value: activeScope,
          options: [
            { value: 'all' as const, label: t.scopeAll },
            { value: 'mine' as const, label: t.scopeMine },
          ],
          onChange: setScope,
        }
      : null,
    noResultsText: activeScope === 'mine' && !query.trim() ? t.noMine : t.noResults,
    query,
    setQuery,
    creating,
    error,
    retry,
    createBox: () => void createBox(),
    otherTypes: {
      open: otherOpen,
      toggleLabel: otherOpen ? t.cancelOther : t.newBoxOther,
      toggle: () => {
        setOtherOpen((open) => !open);
      },
      options: [
        { prefix: 'CR', label: t.newBoxCar, create: () => void createBox('CR') },
        { prefix: 'CI', label: t.newBoxInternal, create: () => void createBox('CI') },
      ],
    },
    rows: visible.map((box) => ({
      code: box.code,
      parent: parentBadge(box, boxes, nestingT),
      open: () => void navigate(packingPaths.detail(box.code)),
      name: box.name || null,
      marks: [...emptyBoxMark(box, marksT), ...boxMarks(box, marksT)],
      to: packingPaths.detail(box.code),
      subtitle: t.rowSubtitle(
        box.category || t.noCategory,
        t.itemsSummary(totalUnits(box), box.items.length),
      ),
    })),
    hasResults: visible.length > 0,
  };
}
