import { Card, Screen, Stack } from '@design/containers';
import { EmptyState } from '@design/feedback';
import { List, ListItem } from '@design/lists';
import { Text } from '@design/typography';
import { useTranslation } from '@/shared/i18n';

/** Aba do assistente: por enquanto só descreve o que vem (tela estática, sem ViewModel). */
export function AssistantSoonPage() {
  const { scoped: t } = useTranslation((translation) => translation.assistant.chat);
  return (
    <Screen title={t.title} subtitle={t.subtitle}>
      <EmptyState icon="✨" title={t.soonTitle} description={t.soonDescription} />
      <Card>
        <Stack gap={2}>
          <Text variant="strong">{t.plannedTitle}</Text>
          <List label={t.plannedTitle}>
            {t.planned.map((line) => (
              <ListItem key={line} title={line} />
            ))}
          </List>
        </Stack>
      </Card>
    </Screen>
  );
}
