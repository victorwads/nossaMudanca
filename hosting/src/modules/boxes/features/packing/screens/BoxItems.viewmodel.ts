import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from '@/shared/i18n';
import {
  changeItemQuantity,
  parseItemInput,
  removeItem,
  totalUnits,
  upsertItem,
  type BoxItem,
} from '../models/box';
import { useBoxSession } from '../context/boxSession';
import { packingPaths } from '../paths';

const now = () => new Date().toISOString();
const newId = () => crypto.randomUUID();

/** Aba Itens: adicionar itens, ajustar quantidades e abrir o detalhe de cada item. */
export function useBoxItemsViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.boxes.packing.detail);
  const session = useBoxSession();
  const navigate = useNavigate();
  const { box } = session;
  const [itemName, setItemName] = useState('');
  const [itemQuantity, setItemQuantity] = useState('1');
  const [itemError, setItemError] = useState<string | null>(null);
  const [itemFocusToken, setItemFocusToken] = useState(0);

  function submitItem() {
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
    session.commitItem(result.box, result.item.id);
    setItemName('');
    setItemQuantity('1');
    setItemFocusToken((token) => token + 1);
  }

  function changeQuantity(item: BoxItem, quantity: number) {
    const next = changeItemQuantity(box, item.id, quantity, now());
    if (quantity < 1) session.commitRemoval(next, item.id);
    else session.commitItem(next, item.id);
  }

  const subtitle = (item: BoxItem) =>
    [item.description, item.photoCount > 0 ? t.itemPhotos(item.photoCount) : t.itemNoPhotos]
      .filter(Boolean)
      .join(' · ');

  return {
    t,
    itemName,
    setItemName,
    itemQuantity,
    setItemQuantity,
    itemError,
    itemFocusToken,
    submitItem,
    itemsTitle: t.itemsTitle(totalUnits(box)),
    items: box.items.map((item) => ({
      id: item.id,
      name: item.name,
      quantity: item.quantity,
      subtitle: subtitle(item),
      decreaseLabel: t.decrease(item.name),
      increaseLabel: t.increase(item.name),
      removeLabel: t.removeItem(item.name),
      open: () => void navigate(packingPaths.item(box.code, item.id)),
      decrease: () => {
        changeQuantity(item, item.quantity - 1);
      },
      increase: () => {
        changeQuantity(item, item.quantity + 1);
      },
      remove: () => {
        session.commitRemoval(removeItem(box, item.id, now()), item.id);
      },
    })),
  };
}
