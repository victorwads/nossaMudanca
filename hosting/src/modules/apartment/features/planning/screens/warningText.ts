import type { ApartmentPlan, FurnitureWarning } from '../models/plan';
import type PlanningTranslation from '../i18n/base';

/** Texto traduzido de cada aviso de posição de um móvel. */
export function warningTexts(
  t: PlanningTranslation['warnings'],
  plan: ApartmentPlan,
  warnings: readonly FurnitureWarning[] = [],
): string[] {
  return warnings.map((warning) => {
    if (warning.kind === 'outside-plan') return t.outsidePlan;
    if (warning.kind === 'outside-room') return t.outsideRoom;
    const other = plan.furniture.find((item) => item.id === warning.otherId);
    return t.overlap(other?.name ?? warning.otherId ?? '');
  });
}
