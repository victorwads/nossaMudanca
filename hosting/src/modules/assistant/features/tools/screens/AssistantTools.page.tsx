import { Collapsible, Screen, Stack } from '@design/containers';
import { AttributeTable, CodeBlock } from '@design/docs';
import { Code, Text } from '@design/typography';
import { useTranslation } from '@/shared/i18n';
import { chatPaths } from '../../chat/paths';
import { toolReference } from '../toolReference';

export function AssistantToolsPage() {
  const { scoped: t } = useTranslation((translation) => translation.assistant.tools);
  return (
    <Screen title={t.title} subtitle={t.subtitle} back={{ to: chatPaths.home, label: t.back }}>
      <Stack>
        {toolReference.map(({ name, title, description, fields, example }) => (
          <Collapsible key={name} title={title} summary={<Code wrap>{name}</Code>}>
            <Text>{description}</Text>
            {fields.length > 0 ? (
              <AttributeTable rows={fields} labels={t.attributes} />
            ) : (
              <Text variant="muted">{t.noInput}</Text>
            )}
            <CodeBlock
              title={t.example}
              language="json"
              code={example}
              copy={t.copy}
              copied={t.copied}
              copyFailed={t.copyFailed}
            />
          </Collapsible>
        ))}
      </Stack>
    </Screen>
  );
}
