import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { FURNITURE_TRANSPORTS } from '@nossa-mudanca/planner-core';
import { splitVolumes, styledVolume, useCatalog } from '@/shared/catalog';
import { useTranslation } from '@/shared/i18n';
import { useMoves } from '@/modules/moves';
import { usePlanSession } from '../context/planSession';
import {
  addFurniture,
  draftOf,
  emptyDraft,
  furnitureColor,
  nextFurnitureId,
  parseDraft,
  removeFurniture,
  toCm,
  updateFurniture,
  type FurnitureDraft,
} from '../models/plan';
import { planningPaths } from '../paths';
import { warningTexts } from './warningText';

export function useFurnitureEditorViewModel(id: string) {
  const { scoped: t, current } = useTranslation((translation) => translation.apartment.planning);
  const { scoped: commons } = useTranslation((translation) => translation.commons);
  const { plan, warnings, commit } = usePlanSession();
  const navigate = useNavigate();
  const creating = id === 'new';
  const editing = plan.furniture.find((item) => item.id === id);
  const [draft, setDraft] = useState(() =>
    editing ? draftOf(editing) : emptyDraft(plan.rooms[0]?.id ?? ''),
  );
  const [error, setError] = useState<string | null>(null);
  const { current: move, local } = useMoves();
  const { state: catalog, retry } = useCatalog(local ? undefined : move?.id);
  const model = catalog.models.find(({ id }) => id === draft.modelId);
  const localized = (entry: { name: string; nameEn?: string | undefined }) =>
    current.locale === 'en-US' ? (entry.nameEn ?? entry.name) : entry.name;
  const materials = catalog.materials;
  const update = (patch: Partial<FurnitureDraft>) => {
    setDraft((previous) => ({ ...previous, ...patch }));
  };
  const materialOptions = (current?: string, fallback?: string) => {
    const defaultSurface = fallback ? materials.find(({ id }) => id === fallback) : undefined;
    return [
      {
        value: '',
        label: defaultSurface
          ? `${t.catalog.defaultMaterial} · ${localized(defaultSurface)}`
          : t.catalog.defaultMaterial,
      },
      ...materials.map((surface) => ({ value: surface.id, label: localized(surface) })),
      ...(current && !materials.some(({ id }) => id === current)
        ? [{ value: current, label: current }]
        : []),
    ];
  };
  const back = planningPaths.tab('moveis');
  function save() {
    const parsed = parseDraft(draft);
    if (!parsed.ok) {
      setError(parsed.error === 'name' ? t.furniture.nameRequired : t.furniture.dimensionsInvalid);
      return;
    }
    if (creating) commit(addFurniture(plan, nextFurnitureId(plan), parsed.value));
    else if (editing) commit(updateFurniture(plan, editing.id, parsed.value));
    void navigate(back, { replace: true });
  }
  function remove() {
    if (!editing || !window.confirm(t.furniture.confirmRemove(editing.name))) return;
    commit(removeFurniture(plan, editing.id));
    void navigate(back, { replace: true });
  }
  const color = editing ? furnitureColor(editing) : undefined;
  const previewSize = useMemo(() => parseDraft({ ...draft, name: 'preview' }), [draft]);
  const scene = useMemo(() => {
    const dims = previewSize.ok
      ? previewSize.value
      : (model?.defaultDims ?? { w: 1, d: 0.6, h: 0.75 });
    const width = dims.w,
      height = dims.h,
      depth = dims.d;
    return {
      ...splitVolumes([
        styledVolume(
          {
            id,
            position: [0, 0, 0],
            size: { width, height, depth },
            ...(color ? { color } : {}),
            label: draft.name,
            dimensionsLabel: t.dimensions(toCm(width), toCm(depth), toCm(height)),
          },
          draft,
          catalog,
        ),
      ]),
      fitKey: `${width}/${height}/${depth}`,
    };
  }, [previewSize, model, id, color, draft, catalog, t]);
  return {
    t,
    draft,
    error,
    save,
    remove,
    commons,
    retry,
    catalogStatus: catalog.status,
    redirect: !creating && !editing ? back : null,
    back,
    creating,
    title: creating ? t.furniture.newTitle : t.furniture.editTitle,
    warnings: editing ? warningTexts(t.warnings, plan, warnings.get(editing.id)) : [],
    scene,
    dimensions: (['w', 'd', 'h'] as const).map((key, i) => ({
      key,
      label: [t.furniture.width, t.furniture.depth, t.furniture.height][i] ?? '',
      value: draft[key],
      set: (value: string) => update({ [key]: value }),
    })),
    roomOptions: [
      ...plan.rooms.map(({ id, name }) => ({ value: id, label: name })),
      { value: '', label: t.furniture.noRoomOption },
    ],
    transports: FURNITURE_TRANSPORTS.map((value) => ({
      value,
      label: t.furniture.transports[value],
    })),
    setName: (name: string) => update({ name }),
    setRoom: (roomId: string) => update({ roomId }),
    setTransport: (value: string) => {
      const transport = FURNITURE_TRANSPORTS.find((entry) => entry === value);
      if (transport) update({ transport });
    },
    modelValue: draft.modelId ?? '',
    modelOptions: [
      { value: '', label: t.catalog.noModel },
      ...catalog.models.map((entry) => ({ value: entry.id, label: localized(entry) })),
      ...(draft.modelId && !model ? [{ value: draft.modelId, label: draft.modelId }] : []),
    ],
    setModel: (modelId: string) =>
      update({ modelId: modelId || undefined, materialOverrides: undefined }),
    materialOptions: materialOptions(draft.materialId),
    setMaterial: (materialId: string) => update({ materialId: materialId || undefined }),
    slots: (model?.materialSlots ?? []).map(({ slot, materialId }) => ({
      slot,
      label: t.catalog.slot(slot),
      value: draft.materialOverrides?.[slot] ?? '',
      options: materialOptions(draft.materialOverrides?.[slot], draft.materialId ?? materialId),
      set: (materialId: string) => {
        const next = Object.fromEntries(
          Object.entries(draft.materialOverrides ?? {}).filter(([name]) => name !== slot),
        );
        if (materialId) next[slot] = materialId;
        update({ materialOverrides: next });
      },
    })),
  };
}
