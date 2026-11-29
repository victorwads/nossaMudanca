import { ButtonLink } from '@design/buttons';
import { Screen } from '@design/containers';
import { EmptyState } from '@design/feedback';
import { useTranslation } from '@/shared/i18n';

export function NotFoundPage() {
  const { scoped: t } = useTranslation((translation) => translation.shell.layout);
  return (
    <Screen title={t.notFoundTitle}>
      <EmptyState
        icon="🧭"
        title={t.notFoundTitle}
        description={t.notFoundDescription}
        action={<ButtonLink to="/">{t.backHome}</ButtonLink>}
      />
    </Screen>
  );
}
