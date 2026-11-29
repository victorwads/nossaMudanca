import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useTranslation } from '@/shared/i18n';
import {
  changeItemQuantity,
  dimensionsToInput,
  parseDimensions,
  parseItemInput,
  removeItem,
  setCategory,
  setDimensions,
  totalUnits,
  updateItem,
  upsertItem,
  type Box,
  type BoxItem,
  type DimensionsInput,
} from '../models/box';
import { useBoxRepository } from '../context/boxRepositoryContext';
import type { BoxRepository } from '../services/boxRepository';
import { packingPaths } from '../paths';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; box: Box }
  | { status: 'notFound' }
  | { status: 'error' };

const now = () => new Date().toISOString();
const newId = () => crypto.randomUUID();

export function useBoxDetailViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.boxes.packing.detail);
  const { scoped: photosT } = useTranslation((translation) => translation.boxes.photos);
  const repository = useBoxRepository();
  const navigate = useNavigate();
  const code = useParams().code ?? '';
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [category, setCategoryDraft] = useState('');
  const [dimensions, setDimensionsDraft] = useState<DimensionsInput>(dimensionsToInput(null));
  const [dimensionsError, setDimensionsError] = useState<string | null>(null);
  const [itemName, setItemName] = useState('');
  const [itemQuantity, setItemQuantity] = useState('1');
  const [itemError, setItemError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [itemFocusToken, setItemFocusToken] = useState(0);
  const [openItemId, setOpenItemId] = useState<string | null>(null);
  const [descriptionDraft, setDescriptionDraft] = useState<{ id: string; text: string } | null>(
    null,
  );

  const fetchBox = useCallback(
    () =>
      repository
        .get(code)
        .then((box) => {
          if (!box) {
            setState({ status: 'notFound' });
            return;
          }
          setState({ status: 'ready', box });
          setCategoryDraft(box.category);
          setDimensionsDraft(dimensionsToInput(box.dimensions));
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

  /** Atualização otimista: mostra a mudança e persiste só o que mudou. */
  function commit(next: Box, persist: (repo: BoxRepository) => Promise<void>) {
    setState({ status: 'ready', box: next });
    setSaveError(null);
    persist(repository).catch(() => {
      setSaveError(t.saveError);
    });
  }

  const commitBox = (next: Box) => {
    commit(next, (repo) => repo.saveBox(next));
  };
  const commitItem = (next: Box, item: BoxItem | undefined) => {
    if (item) commit(next, (repo) => repo.saveItem(next, item));
  };
  const commitRemoval = (next: Box, itemId: string) => {
    commit(next, (repo) => repo.removeItem(next, itemId));
  };

  function changeQuantity(current: Box, item: BoxItem, quantity: number) {
    const next = changeItemQuantity(current, item.id, quantity, now());
    if (quantity < 1) commitRemoval(next, item.id);
    else
      commitItem(
        next,
        next.items.find((candidate) => candidate.id === item.id),
      );
  }

  function submitItem() {
    if (!box) return;
    const parsed = parseItemInput(itemName);
    const quantity = parsed.quantity ?? Number(itemQuantity);
    if (!parsed.name) {
      setItemError(t.itemNameRequired);
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      setItemError(t.quantityInvalid);
      return;
    }
    setItemError(null);
    const result = upsertItem(box, { name: parsed.name, quantity }, now(), newId);
    commitItem(result.box, result.item);
    setItemName('');
    setItemQuantity('1');
    setItemFocusToken((token) => token + 1);
  }

  function commitCategory() {
    if (!box) return;
    const next = setCategory(box, category, now());
    if (next !== box) commitBox(next);
  }

  function saveDimensions() {
    if (!box) return;
    const result = parseDimensions(dimensions);
    if (!result.ok) {
      setDimensionsError(
        result.error === 'incomplete' ? t.dimensionsIncomplete : t.dimensionsInvalid,
      );
      return;
    }
    setDimensionsError(null);
    commitBox(setDimensions(box, result.value, now()));
    setDimensionsDraft(dimensionsToInput(result.value));
  }

  function clearDimensions() {
    if (!box) return;
    setDimensionsError(null);
    setDimensionsDraft(dimensionsToInput(null));
    commitBox(setDimensions(box, null, now()));
  }

  async function deleteBox() {
    if (!box || !window.confirm(t.confirmDelete(box.code))) return;
    try {
      await repository.remove(box.code);
      void navigate(packingPaths.list);
    } catch {
      setSaveError(t.saveError);
    }
  }

  const openItem = box?.items.find((item) => item.id === openItemId) ?? null;
  const openItemDescription =
    openItem && descriptionDraft?.id === openItem.id
      ? descriptionDraft.text
      : (openItem?.description ?? '');

  function saveItemDescription() {
    if (!box || !openItem || descriptionDraft?.id !== openItem.id) return;
    const description = descriptionDraft.text.trim();
    setDescriptionDraft(null);
    if (description === openItem.description) return;
    const next = updateItem(box, openItem.id, { description }, now());
    commitItem(
      next,
      next.items.find((item) => item.id === openItem.id),
    );
  }

  const itemSubtitle = (item: BoxItem) => {
    const parts = [
      item.description,
      item.photoCount > 0 ? t.itemPhotos(item.photoCount) : '',
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(' · ') : null;
  };

  const setDimension = (key: keyof DimensionsInput) => (value: string) =>
    setDimensionsDraft((current) => ({ ...current, [key]: value }));

  return {
    t,
    status: state.status,
    code,
    box,
    labelSources: box ? [box] : [],
    backTo: packingPaths.list,
    retry,
    saveError,
    category,
    setCategory: setCategoryDraft,
    commitCategory,
    dimensions,
    setWidth: setDimension('width'),
    setHeight: setDimension('height'),
    setDepth: setDimension('depth'),
    dimensionsError,
    dimensionsSummary: box?.dimensions
      ? t.dimensionsSaved(
          t.dimensionsSummary(
            box.dimensions.widthCm,
            box.dimensions.heightCm,
            box.dimensions.depthCm,
          ),
        )
      : null,
    saveDimensions,
    clearDimensions,
    itemName,
    setItemName,
    itemQuantity,
    setItemQuantity,
    itemError,
    itemFocusToken,
    submitItem,
    itemsTitle: t.itemsTitle(box ? totalUnits(box) : 0),
    items: (box?.items ?? []).map((item) => ({
      id: item.id,
      name: item.name,
      quantity: item.quantity,
      decreaseLabel: t.decrease(item.name),
      increaseLabel: t.increase(item.name),
      removeLabel: t.removeItem(item.name),
      subtitle: itemSubtitle(item),
      openLabel: t.openItem(item.name),
      open: () => {
        setOpenItemId(item.id);
      },
      decrease: () => {
        if (box) changeQuantity(box, item, item.quantity - 1);
      },
      increase: () => {
        if (box) changeQuantity(box, item, item.quantity + 1);
      },
      remove: () => {
        if (box) commitRemoval(removeItem(box, item.id, now()), item.id);
      },
    })),
    openItem: openItem && {
      id: openItem.id,
      name: openItem.name,
      description: openItemDescription,
    },
    photoTarget: box ? { boxCode: box.code } : null,
    itemPhotoTarget: box && openItem ? { boxCode: box.code, itemId: openItem.id } : null,
    photosTitle: photosT.boxTitle(box?.photoCount ?? 0),
    setBoxPhotoCount: (photoCount: number) => {
      setState((current) =>
        current.status === 'ready'
          ? { status: 'ready', box: { ...current.box, photoCount } }
          : current,
      );
    },
    setItemPhotoCount: (photoCount: number) => {
      if (openItem) {
        setState((current) =>
          current.status === 'ready'
            ? {
                status: 'ready',
                box: updateItem(current.box, openItem.id, { photoCount }, current.box.updatedAt),
              }
            : current,
        );
      }
    },
    setItemDescription: (text: string) => {
      if (openItem) setDescriptionDraft({ id: openItem.id, text });
    },
    saveItemDescription,
    closeItem: () => {
      saveItemDescription();
      setOpenItemId(null);
    },
    deleteBox: () => void deleteBox(),
  };
}
