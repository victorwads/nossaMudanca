import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useSemanticSearch, type SemanticHit } from '@/modules/assistant';
import { useSession } from '@/modules/shell';
import { useTranslation } from '@/shared/i18n';
import {
  matchesBoxFilters,
  matchesBoxQuery,
  NO_BOX_FILTERS,
  totalUnits,
  type Box,
  type BoxPrefix,
  type BoxFilters,
} from '../models/box';
import { boxScopeStorage } from '../services/boxScopeStorage';
import { boxMarks, emptyBoxMark } from './boxMarks';
import { parentBadge } from './nesting';
import { useBoxRepository } from '../context/boxRepositoryContext';
import { packingPaths } from '../paths';

type LoadState = { status: 'loading' } | { status: 'ready'; boxes: Box[] } | { status: 'error' };

export function useBoxListViewModel(selectedCode: string | undefined, revision: number) {
  const { scoped: t } = useTranslation((translation) => translation.boxes.packing.list);
  const { scoped: marksT } = useTranslation((translation) => translation.boxes.packing.marks);
  const { scoped: nestingT } = useTranslation((translation) => translation.boxes.packing.nesting);
  const repository = useBoxRepository();
  const navigate = useNavigate();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const session = useSession();
  const uid = session.status === 'signedIn' ? session.user.uid : null;
  const [query, setQuery] = useState('');
  const [stored, setStored] = useState<BoxFilters>(() => boxScopeStorage.get());
  // Sem usuário (mudança local), não há "minhas": o filtro fica desligado.
  const filters = useMemo<BoxFilters>(
    () => ({ ...stored, mineOnly: !!uid && stored.mineOnly }),
    [stored, uid],
  );
  const setFilter = (key: keyof BoxFilters, value: boolean) => {
    const next = { ...stored, [key]: value };
    setStored(next);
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
  }, [fetchBoxes, revision]);

  function retry() {
    setState({ status: 'loading' });
    void fetchBoxes();
  }

  const boxes = useMemo(() => (state.status === 'ready' ? state.boxes : []), [state]);
  // A ordem vem do repositório (sortBoxes); filtro e busca só recortam a lista.
  const visible = useMemo(
    () =>
      boxes.filter((box) => matchesBoxFilters(box, filters, uid) && matchesBoxQuery(box, query)),
    [boxes, filters, uid, query],
  );

  const semantic = useSemanticSearch(query);
  const semanticRows = useMemo(() => {
    const byCode = new Map(boxes.map((box) => [box.code, box]));
    const kindLabel = (hit: SemanticHit, box: Box) => {
      if (hit.entity === 'item') {
        const item = box.items.find((entry) => entry.id === hit.itemId);
        return item ? t.semanticItem(item.name) : null;
      }
      if (hit.entity === 'photo') return t.semanticPhoto;
      if (hit.entity === 'audio') return t.semanticAudio;
      return t.semanticBox;
    };
    const target = (hit: SemanticHit, code: string) => {
      if (hit.itemId) return packingPaths.item(code, hit.itemId);
      if (hit.entity === 'photo') return packingPaths.tab(code, 'fotos');
      if (hit.entity === 'audio') return packingPaths.tab(code, 'audios');
      return packingPaths.detail(code);
    };
    // Vetores de caixas/itens removidos (até a próxima limpeza do índice) não aparecem.
    return semantic.hits.flatMap((hit) => {
      const box = byCode.get(hit.boxCode);
      const kind = box && kindLabel(hit, box);
      if (!box || !kind || !matchesBoxFilters(box, filters, uid)) return [];
      if (hit.itemId && !box.items.some((entry) => entry.id === hit.itemId)) return [];
      return [
        {
          key: hit.key,
          title: [box.code, kind].join(' · '),
          subtitle: hit.text.length > 160 ? `${hit.text.slice(0, 157)}…` : hit.text,
          to: target(hit, box.code),
        },
      ];
    });
  }, [semantic.hits, boxes, t, filters, uid]);

  async function createBox(prefix: BoxPrefix = 'CX') {
    setCreating(true);
    setError(null);
    try {
      const box = await repository.create(null, prefix);
      void navigate(packingPaths.tab(box.code, 'detalhes'));
      void fetchBoxes();
    } catch {
      setError(t.createError);
    } finally {
      setCreating(false);
    }
  }

  return {
    t,
    status: state.status,
    total: boxes.length,
    printBatchTo: packingPaths.batchLabels,
    filters: [
      ...(uid
        ? [
            {
              id: 'mine',
              label: t.filterMine,
              pressed: filters.mineOnly,
              onToggle: (checked: boolean) => {
                setFilter('mineOnly', checked);
              },
            },
          ]
        : []),
      {
        id: 'open',
        label: t.filterOpen,
        pressed: filters.openOnly,
        onToggle: (checked: boolean) => {
          setFilter('openOnly', checked);
        },
      },
      {
        id: 'empty',
        label: t.filterEmpty,
        pressed: filters.emptyOnly,
        onToggle: (checked: boolean) => {
          setFilter('emptyOnly', checked);
        },
      },
    ],
    hasActiveFilters: filters.mineOnly || filters.openOnly || filters.emptyOnly,
    clearFilters: () => {
      setStored(NO_BOX_FILTERS);
      boxScopeStorage.set(NO_BOX_FILTERS);
    },
    noResultsText:
      !query.trim() && filters.mineOnly && !filters.openOnly && !filters.emptyOnly
        ? t.noMine
        : !query.trim() && (filters.mineOnly || filters.openOnly || filters.emptyOnly)
          ? t.noFiltered
          : t.noResults,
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
      current: box.code === selectedCode,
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
    semantic: {
      visible: semantic.available,
      searching: semantic.status === 'searching',
      searchingLabel: semantic.loadingModel ? t.semanticLoadingModel : t.semanticSearching,
      failed: semantic.status === 'error',
      empty: semantic.status === 'ready' && semanticRows.length === 0,
      rows: semanticRows,
    },
  };
}
