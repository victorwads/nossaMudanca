import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { toLabelSource, type Box } from '../models/box';
import { useBoxRepository } from '../context/boxRepositoryContext';
import { packingPaths } from '../paths';

type LoadState = { status: 'loading' } | { status: 'ready'; boxes: Box[] } | { status: 'error' };

/** Etiquetas em lote: todas as caixas da mudança no painel de impressão (seleção e cópias nele). */
export function useBatchLabelsViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.boxes.packing.batchLabels);
  const repository = useBoxRepository();
  const [state, setState] = useState<LoadState>({ status: 'loading' });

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

  const boxes = state.status === 'ready' ? state.boxes : [];
  return {
    t,
    status: state.status,
    back: { to: packingPaths.list, label: t.back },
    subtitle: state.status === 'ready' ? t.subtitle(boxes.length) : undefined,
    labelSources: boxes.map(toLabelSource),
    retry: () => {
      setState({ status: 'loading' });
      void fetchBoxes();
    },
  };
}
