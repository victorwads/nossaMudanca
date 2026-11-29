import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from '@/shared/i18n';
import { matchesBoxQuery, toLabelSource, totalUnits, type Box } from '../models/box';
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
    labelSources: boxes.map(toLabelSource),
    query,
    setQuery,
    creating,
    error,
    retry,
    createBox: () => void createBox(),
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
