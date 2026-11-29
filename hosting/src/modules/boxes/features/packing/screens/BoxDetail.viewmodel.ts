import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useTranslation } from '@/shared/i18n';
import {
  addItem,
  changeItemQuantity,
  dimensionsToInput,
  parseDimensions,
  parseItemInput,
  removeItem,
  setCategory,
  setDimensions,
  totalUnits,
  type Box,
  type DimensionsInput,
} from '../models/box';
import { useBoxRepository } from '../context/boxRepositoryContext';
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

  /** Atualização otimista: mostra a mudança e persiste em seguida. */
  function commit(next: Box) {
    setState({ status: 'ready', box: next });
    setSaveError(null);
    repository.save(next).catch(() => {
      setSaveError(t.saveError);
    });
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
    commit(addItem(box, { name: parsed.name, quantity }, now(), newId));
    setItemName('');
    setItemQuantity('1');
    setItemFocusToken((token) => token + 1);
  }

  function commitCategory() {
    if (box) commit(setCategory(box, category, now()));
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
    commit(setDimensions(box, result.value, now()));
    setDimensionsDraft(dimensionsToInput(result.value));
  }

  function clearDimensions() {
    if (!box) return;
    setDimensionsError(null);
    setDimensionsDraft(dimensionsToInput(null));
    commit(setDimensions(box, null, now()));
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
      decrease: () => box && commit(changeItemQuantity(box, item.id, item.quantity - 1, now())),
      increase: () => box && commit(changeItemQuantity(box, item.id, item.quantity + 1, now())),
      remove: () => box && commit(removeItem(box, item.id, now())),
    })),
    deleteBox: () => void deleteBox(),
  };
}
