import { useState } from 'react';
import { useCatalog } from '@/shared/catalog';
import { useTranslation } from '@/shared/i18n';
import { usePlanSession } from '../context/planSession';
import { draftOf, parseDraft, updateFurniture } from '../models/plan';

export function useCatalogViewModel() {
  const { scoped: t, current } = useTranslation((translation) => translation.apartment.planning);
  const { scoped: commons } = useTranslation((translation) => translation.commons);
  const { plan, commit } = usePlanSession();
  const { state, retry } = useCatalog();
  const [type, setType] = useState('models');
  const [filter, setFilter] = useState('');
  const [targetId, setTarget] = useState('');
  const [applied, setApplied] = useState<string | null>(null);
  const target = plan.furniture.find(({ id }) => id === targetId);
  const localized = (entry: { name: string; nameEn?: string }) =>
    current.locale === 'en-US' ? (entry.nameEn ?? entry.name) : entry.name;
  const models = state.status === 'ready' ? state.models : [];
  const materials = state.status === 'ready' ? state.materials : [];
  const filterOptions =
    type === 'models'
      ? [...new Map(models.map((model) => [model.kind, localized(model)])).entries()].map(
          ([value, label]) => ({ value, label }),
        )
      : Object.entries(t.catalog.categories).map(([value, label]) => ({ value, label }));
  const entries =
    type === 'models'
      ? models.filter((model) => !filter || model.kind === filter)
      : materials.filter((material) => !filter || material.category === filter);
  return {
    t: t.catalog,
    commons,
    status: state.status,
    retry,
    type,
    filter,
    targetId,
    applied,
    setType: (type: string) => {
      setType(type);
      setFilter('');
    },
    setFilter,
    setTarget,
    types: Object.entries(t.catalog.types).map(([value, label]) => ({ value, label })),
    filters: [{ value: '', label: t.catalog.all }, ...filterOptions],
    targets: [
      { value: '', label: t.catalog.noTarget },
      ...plan.furniture.map(({ id, name }) => ({ value: id, label: name })),
    ],
    entries: entries.map((entry) => ({
      id: entry.id,
      name: localized(entry),
      detail:
        'defaultDims' in entry
          ? t.dimensions(
              entry.defaultDims.w * 100,
              entry.defaultDims.d * 100,
              entry.defaultDims.h * 100,
            )
          : t.catalog.categories[entry.category],
      url:
        entry.thumbnail && state.status === 'ready'
          ? state.thumbnails.get(entry.thumbnail)
          : undefined,
      color: 'color' in entry ? entry.color : undefined,
      canApply: Boolean(target),
      apply: () => {
        if (!target) return;
        const draft = draftOf(target);
        const parsed = parseDraft(draft);
        if (!parsed.ok) return;
        const fields = { ...parsed.value, w: target.w, d: target.d, h: target.h };
        if ('defaultDims' in entry && target.modelId !== entry.id) {
          fields.modelId = entry.id;
          delete fields.materialOverrides;
        }
        if ('category' in entry) fields.materialId = entry.id;
        commit(updateFurniture(plan, target.id, fields));
        setApplied(entry.id);
      },
    })),
  };
}
