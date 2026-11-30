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
  const previous = params.get('movel');
  const redirect =
    previous === 'novo'
      ? planningPaths.newFurniture
      : previous && plan.furniture.some(({ id }) => id === previous)
        ? planningPaths.editFurniture(previous)
        : null;
  return {
    t,
    redirect,
    title: t.furniture.title(plan.furniture.length),
    newTo: planningPaths.newFurniture,
    empty: !plan.furniture.length,
    groups: furnitureByRoom(plan).map((group) => {
      const title = group.room?.name ?? t.furniture.noRoom;
      return {
        id: group.room?.id ?? '-',
        title,
        label: t.furniture.listLabel(title),
        furniture: group.furniture.map((item) => ({
          id: item.id,
          name: item.name,
          dimensions: t.dimensions(toCm(item.w), toCm(item.d), toCm(item.h)),
          transport: item.transport,
          warnings: warningTexts(t.warnings, plan, warnings.get(item.id)),
          to: planningPaths.editFurniture(item.id),
        })),
      };
    }),
  };
}
