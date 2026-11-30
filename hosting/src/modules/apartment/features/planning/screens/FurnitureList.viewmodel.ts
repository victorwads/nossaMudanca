import { furnitureSearchEntry, matchFurniture } from '@nossa-mudanca/app-tools';
import { useState } from 'react';
import { useSemanticSearch } from '@/modules/assistant';
import { useSearchParams } from 'react-router';
import { useTranslation } from '@/shared/i18n';
import { usePlanSession } from '../context/planSession';
import { furnitureByRoom, toCm } from '../models/plan';
import { planningPaths } from '../paths';
import { warningTexts } from './warningText';

export function useFurnitureListViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.apartment.planning);
  const { plan, warnings } = usePlanSession();
  const [params] = useSearchParams();
  const [query, setQuery] = useState('');
  const text = query.trim();
  const semantic = useSemanticSearch(text, 'furniture');
  const previous = params.get('movel');
  const redirect =
    previous === 'novo'
      ? planningPaths.newFurniture
      : previous && plan.furniture.some(({ id }) => id === previous)
        ? planningPaths.editFurniture(previous)
        : null;
  const matches = new Set<string>();
  const rows = new Map<string, ReturnType<typeof furnitureRow>>();
  function furnitureRow(item: (typeof plan.furniture)[number], room: string) {
    return {
      id: item.id,
      name: item.name,
      room,
      dimensions: t.dimensions(toCm(item.w), toCm(item.d), toCm(item.h)),
      transport: item.transport,
      warnings: warningTexts(t.warnings, plan, warnings.get(item.id)),
      to: planningPaths.editFurniture(item.id),
    };
  }
  const groups = furnitureByRoom(plan).flatMap((group) => {
    const title = group.room?.name ?? t.furniture.noRoom;
    const furniture = group.furniture.flatMap((item) => {
      const row = furnitureRow(item, title);
      rows.set(item.id, row);
      if (text && !matchFurniture(furnitureSearchEntry(item, group.room?.name ?? null), text))
        return [];
      matches.add(item.id);
      return [row];
    });
    return furniture.length
      ? [{ id: group.room?.id ?? '-', title, label: t.furniture.listLabel(title), furniture }]
      : [];
  });
  // Link to the live plan; do not show stale/removed results from the index snapshot.
  const semanticRows = semantic.hits.flatMap(({ id }) =>
    matches.has(id) ? [] : (rows.get(id) ?? []),
  );
  return {
    t,
    redirect,
    title: t.furniture.title(plan.furniture.length),
    newTo: planningPaths.newFurniture,
    empty: !plan.furniture.length,
    query,
    setQuery,
    groups,
    semanticRows,
    searching: semantic.status === 'searching',
    noMatches: Boolean(
      text && !groups.length && !semanticRows.length && semantic.status !== 'searching',
    ),
  };
}
