import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from '@/shared/i18n';
import { matchesBoxQuery, totalUnits, type Box } from '../models/box';
import { useBoxRepository } from '../context/boxRepositoryContext';
import { packingPaths } from '../paths';

type LoadState = { status: 'loading' } | { status: 'ready'; boxes: Box[] } | { status: 'error' };

export function useBoxListViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.boxes.packing.list);
  const repository = useBoxRepository();
  const navigate = useNavigate();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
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
  const visible = useMemo(() => boxes.filter((box) => matchesBoxQuery(box, query)), [boxes, query]);

  async function createBox() {
    setCreating(true);
    setError(null);
    try {
      const box = await repository.create();
      void navigate(packingPaths.detail(box.code));
    } catch {
      setError(t.createError);
      setCreating(false);
    }
  }

  return {
    t,
    status: state.status,
    total: boxes.length,
    allBoxes: boxes,
    query,
    setQuery,
    creating,
    error,
    retry,
    createBox: () => void createBox(),
    rows: visible.map((box) => ({
      code: box.code,
      to: packingPaths.detail(box.code),
      subtitle: t.rowSubtitle(
        box.category || t.noCategory,
        t.itemsSummary(totalUnits(box), box.items.length),
      ),
    })),
    hasResults: visible.length > 0,
  };
}
