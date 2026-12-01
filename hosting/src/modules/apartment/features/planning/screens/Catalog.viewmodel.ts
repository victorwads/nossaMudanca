import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { getMaterial } from '@nossa-mudanca/materials';
import { BOX_MODEL_ID } from '@nossa-mudanca/planner-core';
import type { Viewer3DModel, Viewer3DPart } from '@design/viewer3d';
import { styledVolume, useCatalog, viewerMaterial } from '@/shared/catalog';
import { useTranslation } from '@/shared/i18n';
import { useMoves } from '@/modules/moves';
import { usePlanSession } from '../context/planSession';
import { draftOf, parseDraft, updateFurniture } from '../models/plan';
import { useMoveModelImport } from '../services/useMoveModelImport';

const shapes = ['sphere', 'box', 'cone', 'torus'] as const;
const parts: readonly Viewer3DPart[] = shapes.map((shape, index) => ({
  shape,
  center: [index * 1.18 - 1.77, 0.5, 0],
  size: { width: 1, height: 1, depth: shape === 'torus' ? 0.3 : 1 },
  slot: 'surface',
}));

export function useCatalogViewModel() {
  const { scoped: t, current } = useTranslation((translation) => translation.apartment.planning);
  const { scoped: commons } = useTranslation((translation) => translation.commons);
  const { plan, commit } = usePlanSession();
  const { current: move, local } = useMoves();
  const moveId = local ? undefined : move?.id;
  const { state, retry } = useCatalog(moveId);
  const [params, setParams] = useSearchParams();
  const type =
    params.has('material') || params.get('view') === 'materials' ? 'materials' : 'models';
  const picked = params.get(type === 'materials' ? 'material' : 'model') ?? '';
  const [filter, setFilter] = useState('');
  const [targetId, setTarget] = useState('');
  const [applied, setApplied] = useState(false);
  const modelImport = useMoveModelImport(retry);
  const [tintState, setTintState] = useState<{ picked: string; value: string }>();
  const tint = tintState?.picked === picked ? tintState.value : undefined;
  const target = plan.furniture.find(({ id }) => id === targetId);
  const localized = (entry: { name: string; nameEn?: string | undefined }) =>
    current.locale === 'en-US' ? (entry.nameEn ?? entry.name) : entry.name;
  const material = type === 'materials' ? getMaterial(picked) : undefined;
  const model = type === 'models' ? state.models.find((entry) => entry.id === picked) : undefined;
  let preview: Viewer3DModel | undefined;
  if (material)
    preview = {
      id: material.id,
      position: [0, 0, 0],
      size: { width: 4.54, height: 1, depth: 1 },
      source: { type: 'procedural', parts },
      materialSlots: { surface: viewerMaterial(material, tint) },
    };
  if (model) {
    const { w, h, d } = model.defaultDims;
    const volume = styledVolume(
      { id: model.id, position: [0, 0, 0], size: { width: w, height: h, depth: d } },
      { modelId: model.id },
      state,
    );
    if ('source' in volume) preview = volume;
  }
  function pick(id: string) {
    setParams(id ? { [type === 'materials' ? 'material' : 'model']: id } : { view: type });
    setTintState(undefined);
    setApplied(false);
  }
  function apply() {
    if (!target || (!material && !model)) return;
    const parsed = parseDraft(draftOf(target));
    if (!parsed.ok) return;
    const fields = {
      ...parsed.value,
      w: target.w,
      d: target.d,
      h: target.h,
      ...(target.color ? { color: target.color } : {}),
    };
    if (model && target.modelId !== model.id) {
      fields.modelId = model.id;
      delete fields.materialOverrides;
    }
    if (material) {
      fields.materialId = material.id;
      if (tint && material.type === 'tintable') fields.color = tint;
    }
    commit(updateFurniture(plan, target.id, fields));
    setApplied(true);
  }
  return {
    t: t.catalog,
    commons,
    type,
    filter,
    targetId,
    applied,
    setFilter,
    setTarget,
    retry,
    setType: (value: string) => {
      setParams({ view: value });
      setFilter('');
      setTintState(undefined);
      setApplied(false);
    },
    types: Object.entries(t.catalog.types).map(([value, label]) => ({ value, label })),
    filters: [
      { value: '', label: t.catalog.all },
      ...Object.entries(t.catalog.categories).map(([value, label]) => ({ value, label })),
    ],
    targets: [
      { value: '', label: t.catalog.noTarget },
      ...plan.furniture.map(({ id, name }) => ({ value: id, label: name })),
    ],
    materials: state.materials
      .filter((entry) => !filter || entry.category === filter)
      .map((entry) => ({ ...entry, name: localized(entry), open: () => pick(entry.id) })),
    models: state.models.map((entry) => ({
      id: entry.id,
      custom: entry.id !== BOX_MODEL_ID,
      name: localized(entry),
      detail: t.dimensions(
        entry.defaultDims.w * 100,
        entry.defaultDims.d * 100,
        entry.defaultDims.h * 100,
      ),
      open: () => pick(entry.id),
    })),
    selectedName: material ? localized(material) : model ? localized(model) : null,
    tint:
      material?.type === 'tintable'
        ? { value: tint ?? material.color, set: (value: string) => setTintState({ picked, value }) }
        : null,
    preview,
    close: () => pick(''),
    apply,
    canApply: Boolean(target),
    status: state.status,
    modelImport,
  };
}
