import { Screen } from '@design/containers';
import { EmptyState } from '@design/feedback';
import { useTranslation } from '@/shared/i18n';

export function TruckPlanPage() {
  const { scoped: t } = useTranslation((translation) => translation.truck.planning);
  return (
    <Screen title={t.title}>
      <EmptyState icon="🚚" title={t.comingSoonTitle} description={t.comingSoonDescription} />
    </Screen>
  );
}
