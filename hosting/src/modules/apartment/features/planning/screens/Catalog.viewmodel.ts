import { useState } from 'react';
import { getMaterial } from '@nossa-mudanca/materials';
import type { Viewer3DModel, Viewer3DPart } from '@design/viewer3d';
import { modelChoice, styledVolume, useCatalog, viewerMaterial } from '@/shared/catalog';
import { useTranslation } from '@/shared/i18n';
import { useSession } from '@/modules/shell';
import { usePlanSession } from '../context/planSession';
import { draftOf, parseDraft, updateFurniture } from '../models/plan';
import { importPersonalModel } from '../services/importPersonalModel';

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
  const session = useSession();
  const uid = session.status === 'signedIn' ? session.user.uid : undefined;
  const { state, retry } = useCatalog(uid, undefined, true);
  const [type, setType] = useState('models');
  const [filter, setFilter] = useState('');
  const [targetId, setTarget] = useState('');
  const [applied, setApplied] = useState(false);
  const [importStatus, setImportStatus] = useState<
    'idle' | 'saving' | 'done' | 'invalid' | 'error' | 'duplicate'
  >('idle');
  const [picked, setPicked] = useState('');
  const [tint, setTint] = useState<string>();
  const target = plan.furniture.find(({ id }) => id === targetId);
  const localized = (entry: { name: string; nameEn?: string | undefined }) =>
    current.locale === 'en-US' ? (entry.nameEn ?? entry.name) : entry.name;
  const material = type === 'materials' ? getMaterial(picked) : undefined;
  const model =
    type === 'models' ? state.models.find((entry) => modelChoice(entry) === picked) : undefined;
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
      { modelId: model.id, modelOwner: model.modelOwner },
      state,
    );
    if ('source' in volume) preview = volume;
  }
  function pick(id: string) {
    setPicked(id);
    setTint(undefined);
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
    if (model && (target.modelId !== model.id || target.modelOwner !== model.modelOwner)) {
      fields.modelId = model.id;
      fields.modelOwner = model.modelOwner;
      delete fields.materialOverrides;
    }
    if (material) {
      fields.materialId = material.id;
      if (tint && material.type === 'tintable') fields.color = tint;
    }
    commit(updateFurniture(plan, target.id, fields));
    setApplied(true);
  }
  async function importModel(file: File) {
    if (!uid || importStatus === 'saving') return;
    setImportStatus('saving');
    const result = await importPersonalModel(file, uid);
    setImportStatus(result);
    if (result === 'done') retry();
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
      setType(value);
      setFilter('');
      pick('');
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
      id: modelChoice(entry),
      personal: Boolean(entry.modelOwner),
      name: localized(entry),
      detail: t.dimensions(
        entry.defaultDims.w * 100,
        entry.defaultDims.d * 100,
        entry.defaultDims.h * 100,
      ),
      open: () => pick(modelChoice(entry)),
    })),
    selectedName: material ? localized(material) : model ? localized(model) : null,
    tint: material?.type === 'tintable' ? { value: tint ?? material.color, set: setTint } : null,
    preview,
    close: () => pick(''),
    apply,
    canApply: Boolean(target),
    signedIn: Boolean(uid),
    status: state.status,
    importStatus,
    importModel,
  };
}
