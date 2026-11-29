import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from '@/shared/i18n';
import {
  addFurniture,
  draftOf,
  emptyDraft,
  furnitureByRoom,
  nextFurnitureId,
  parseDraft,
  removeFurniture,
  toCm,
  updateFurniture,
  type FurnitureDraft,
} from '../models/plan';
import { usePlanSession } from '../context/planSession';
import { warningTexts } from './warningText';

const EDIT_PARAM = 'movel';
const NEW_ID = 'novo';

/** Aba Móveis: lista por cômodo e editor (nome, medidas em cm, cômodo, vai no caminhão). */
export function useFurnitureListViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.apartment.planning);
  const { plan, warnings, commit } = usePlanSession();
  const [params, setParams] = useSearchParams();
  const editingId = params.get(EDIT_PARAM);
  const editing = plan.furniture.find((item) => item.id === editingId) ?? null;
  const creating = editingId === NEW_ID;
  const open = creating || editing !== null;
  const defaultRoom = plan.rooms[0]?.id ?? '';

  // Rascunho do formulário, recriado quando outro móvel é aberto.
  const [draftState, setDraftState] = useState<{ id: string | null; draft: FurnitureDraft }>({
    id: null,
    draft: emptyDraft(defaultRoom),
  });
  const [error, setError] = useState<string | null>(null);
  const draft =
    draftState.id === editingId
      ? draftState.draft
      : editing
        ? draftOf(editing)
        : emptyDraft(defaultRoom);

  function openEditor(id: string | null) {
    setError(null);
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (id) next.set(EDIT_PARAM, id);
        else next.delete(EDIT_PARAM);
        return next;
      },
      { replace: id === null },
    );
  }

  const update = (patch: Partial<FurnitureDraft>) => {
    setDraftState({ id: editingId, draft: { ...draft, ...patch } });
  };

  function save() {
    const result = parseDraft(draft);
    if (!result.ok) {
      setError(result.error === 'name' ? t.furniture.nameRequired : t.furniture.dimensionsInvalid);
      return;
    }
    if (creating) commit(addFurniture(plan, nextFurnitureId(plan), result.value));
    else if (editing) commit(updateFurniture(plan, editing.id, result.value));
    openEditor(null);
  }

  function remove() {
    if (!editing || !window.confirm(t.furniture.confirmRemove(editing.name))) return;
    commit(removeFurniture(plan, editing.id));
    openEditor(null);
  }

  const groups = furnitureByRoom(plan).map((group) => {
    const roomName = group.room?.name ?? t.furniture.noRoom;
    return {
      id: group.room?.id ?? '-',
      title: roomName,
      label: t.furniture.listLabel(roomName),
      furniture: group.furniture.map((item) => ({
        id: item.id,
        name: item.name,
        dimensions: t.dimensions(toCm(item.w), toCm(item.d), toCm(item.h)),
        goesInTruck: item.goesInTruck,
        warnings: warningTexts(t.warnings, plan, warnings.get(item.id)),
        open: () => {
          openEditor(item.id);
        },
      })),
    };
  });

  return {
    t,
    title: t.furniture.title(plan.furniture.length),
    groups,
    empty: plan.furniture.length === 0,
    add: () => {
      openEditor(NEW_ID);
    },
    editor: {
      open,
      creating,
      title: creating ? t.furniture.newTitle : t.furniture.editTitle,
      draft,
      error,
      warnings: editing ? warningTexts(t.warnings, plan, warnings.get(editing.id)) : [],
      roomOptions: [
        ...plan.rooms.map((room) => ({ value: room.id, label: room.name })),
        { value: '', label: t.furniture.noRoomOption },
      ],
      setName: (name: string) => {
        update({ name });
      },
      setWidth: (w: string) => {
        update({ w });
      },
      setDepth: (d: string) => {
        update({ d });
      },
      setHeight: (h: string) => {
        update({ h });
      },
      setRoom: (roomId: string) => {
        update({ roomId });
      },
      setGoesInTruck: (goesInTruck: boolean) => {
        update({ goesInTruck });
      },
      save,
      remove,
      close: () => {
        openEditor(null);
      },
    },
  };
}
