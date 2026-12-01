import { Button } from '@design/buttons';
import { Screen } from '@design/containers';
import {
  AttributeTable,
  CodeBlock,
  DocIndex,
  ReferenceEntry,
  ReferenceGroup,
  ReferenceLayout,
} from '@design/docs';
import { TextField } from '@design/forms';
import { Icon, Text } from '@design/typography';
import { useTranslation } from '@/shared/i18n';
import { chatPaths } from '../../chat/paths';
import { useAssistantToolsViewModel } from './AssistantTools.viewmodel';

const domainIcons = {
  move: 'map-pin',
  boxes: 'package',
  home: 'house',
  truck: 'truck',
  chat: 'message-circle',
} as const;

export function AssistantToolsPage() {
  const { scoped: t } = useTranslation((translation) => translation.assistant.tools);
  const vm = useAssistantToolsViewModel(t.labels);
  return (
    <Screen
      title={t.title}
      subtitle={t.subtitle}
      back={{ to: chatPaths.home, label: t.back }}
      actions={
        <TextField
          label={t.search}
          placeholder={t.placeholder}
          type="search"
          value={vm.query}
          onChange={vm.search}
        />
      }
    >
      <ReferenceLayout
        index={
          vm.groups.length > 0 && (
            <DocIndex
              label={t.index}
              entries={vm.groups.map(({ id }) => ({ id, title: t.domains[id].title }))}
              onNavigate={vm.expand}
            />
          )
        }
      >
        {vm.groups.map(({ id, tools }) => (
          <ReferenceGroup
            key={id}
            id={id}
            title={t.domains[id].title}
            intro={t.domains[id].summary}
            icon={<Icon name={domainIcons[id]} size={20} />}
            count={{ value: tools.length, label: t.countLabel }}
            expanded={!vm.collapsed.includes(id)}
            onToggle={() => vm.toggle(id)}
          >
            {tools.map(({ name, description, icon, access, fields, example }) => (
              <ReferenceEntry
                key={name}
                name={name}
                title={t.labels[name]?.title ?? name}
                description={t.labels[name]?.summary ?? description}
                icon={<Icon name={icon} />}
                badge={access && { label: t.access[access], tone: access }}
                note={{ label: t.technical, text: description, language: 'en' }}
              >
                {fields.length > 0 ? (
                  <AttributeTable compact caption={t.fields} rows={fields} labels={t.attributes} />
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
              </ReferenceEntry>
            ))}
          </ReferenceGroup>
        ))}
        {vm.groups.length === 0 && (
          <>
            <Text>{t.empty}</Text>
            <Button variant="ghost" onClick={() => vm.search('')}>
              {t.clear}
            </Button>
          </>
        )}
      </ReferenceLayout>
    </Screen>
  );
}
