import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useTranslation } from '@/shared/i18n';
import {
  changeItemQuantity,
  removeItem,
  renameItem,
  setClosed,
  setMediaCount,
  updateItem,
} from '../models/box';
import { findItem, useBoxSession } from '../context/boxSession';
import { packingPaths } from '../paths';

const now = () => new Date().toISOString();

/** Detalhe do item (rota própria): nome, quantidade, descrição e fotos do item. */
export function useItemDetailViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.boxes.packing.item);
  const { scoped: photosT } = useTranslation((translation) => translation.boxes.photos);
  const session = useBoxSession();
  const navigate = useNavigate();
  const { box } = session;
  const itemId = useParams().itemId ?? '';
  const item = findItem(box, itemId) ?? null;
  const [name, setName] = useState(item?.name ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const itemsPath = packingPaths.tab(box.code, 'itens');

  function commitName() {
    if (!item) return;
    if (!name.trim()) {
      setNameError(t.nameRequired);
      return;
    }
    setNameError(null);
    const next = renameItem(box, item.id, name, now());
    const renamed = findItem(next, item.id);
    if (renamed) setName(renamed.name);
    if (next !== box) session.commitItem(next, item.id);
  }

  function commitDescription() {
    if (!item) return;
    const value = description.trim();
    setDescription(value);
    if (value !== item.description) {
      session.commitItem(updateItem(box, item.id, { description: value }, now()), item.id);
    }
  }

  function setQuantity(quantity: number) {
    if (!item || quantity < 1) return;
    session.commitItem(changeItemQuantity(box, item.id, quantity, now()), item.id);
  }

  function remove() {
    if (!item || !window.confirm(t.confirmRemove(item.name))) return;
    session.commitRemoval(removeItem(box, item.id, now()), item.id);
    void navigate(itemsPath);
  }

  return {
    t,
    found: item !== null,
    back: { to: itemsPath, label: t.back },
    title: item?.name ?? '',
    photosTitle: photosT.itemTitle(item?.photoCount ?? 0),
    photoTarget: { boxCode: box.code, itemId },
    photosLocked: !!box.closed,
    reopenBox: () => {
      session.commitBox(setClosed(box, false, now()));
    },
    setPhotoCount: (photoCount: number) => {
      session.replace((current) =>
        setMediaCount(current, { itemPhotos: { itemId, count: photoCount } }, now()),
      );
    },
    name,
    setName,
    commitName,
    nameError,
    quantity: item?.quantity ?? 0,
    decrease: () => {
      if (item) setQuantity(item.quantity - 1);
    },
    increase: () => {
      if (item) setQuantity(item.quantity + 1);
    },
    decreaseLabel: t.decrease,
    increaseLabel: t.increase,
    description,
    setDescription,
    commitDescription,
    remove,
  };
}
