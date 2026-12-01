import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_FRAGILE_COPIES, labelPrintCounts, type PrintCounts } from '@/modules/labels';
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
  const [labelSaveError, setLabelSaveError] = useState(false);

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

  /**
   * Atalho "só etiquetas FRÁGIL": só as caixas frágeis, cópias 0 e FRÁGIL 2. As quantidades
   * anteriores voltam ao sair do atalho ou da tela.
   */
  const previousCounts = useRef<PrintCounts | null>(null);
  const [onlyFragile, setOnlyFragile] = useState(false);
  const restoreCounts = useCallback(() => {
    if (previousCounts.current) labelPrintCounts.set(previousCounts.current);
    previousCounts.current = null;
  }, []);
  useEffect(() => restoreCounts, [restoreCounts]);

  const boxes = state.status === 'ready' ? state.boxes : [];
  const fragileBoxes = boxes.filter((box) => box.fragile);
  const shown = onlyFragile ? fragileBoxes : boxes;
  return {
    t,
    status: state.status,
    back: { to: packingPaths.list, label: t.back },
    subtitle:
      state.status !== 'ready'
        ? undefined
        : onlyFragile
          ? t.onlyFragileSubtitle(shown.length)
          : t.subtitle(boxes.length),
    labelSources: shown.map(toLabelSource),
    labelSaveError,
    onBoxPrinted: (code: string) => {
      const box = shown.find((candidate) => candidate.code === code);
      if (!box) return;
      void repository.setLabel(box, new Date().toISOString()).catch(() => {
        setLabelSaveError(true);
      });
    },
    onlyFragile: {
      available: fragileBoxes.length > 0,
      active: onlyFragile,
      label: onlyFragile ? t.allBoxes : t.onlyFragile(fragileBoxes.length),
      toggle: () => {
        if (onlyFragile) {
          restoreCounts();
          setOnlyFragile(false);
          return;
        }
        previousCounts.current = labelPrintCounts.get();
        labelPrintCounts.set({ copies: 0, fragileCopies: DEFAULT_FRAGILE_COPIES });
        setOnlyFragile(true);
      },
    },
    retry: () => {
      setState({ status: 'loading' });
      void fetchBoxes();
    },
  };
}
