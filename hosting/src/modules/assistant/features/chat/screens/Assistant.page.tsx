import { Button, ButtonLink } from '@design/buttons';
import {
  ChatBubble,
  ChatComposer,
  ChatErrorActions,
  ChatLayout,
  ChatMessageList,
  QuickReplies,
  ToolCallCard,
  TypingIndicator,
} from '@design/chat';
import { Row, Screen } from '@design/containers';
import { Badge, Banner, EmptyState, Loading } from '@design/feedback';
import { Text } from '@design/typography';
import { useTranslation } from '@/shared/i18n';
import { NanoAvailabilityNotice } from '../../nano/components/NanoAvailabilityNotice';
import { toolPaths } from '../../tools/paths';
import { useAssistantViewModel } from './Assistant.viewmodel';

/** Aba Assistente (Beta): chat com a IA usando as ferramentas do app. */
export function AssistantPage() {
  const vm = useAssistantViewModel();
  const { t } = vm;
  const { scoped: tools } = useTranslation((translation) => translation.assistant.tools);
  const toolsLink = (
    <ButtonLink to={toolPaths.reference} size="small" variant="secondary">
      {tools.link}
    </ButtonLink>
  );
  const title = (
    <Row gap={2}>
      {t.title}
      <Badge tone="neutral">{t.beta}</Badge>
    </Row>
  );

  const nanoNotice = vm.nanoNotice && <NanoAvailabilityNotice kind={vm.nanoNotice} />;

  if (vm.availability !== 'ready') {
    const local = vm.availability === 'local';
    return (
      <Screen title={title} subtitle={t.subtitle} actions={toolsLink}>
        {nanoNotice}
        <EmptyState
          icon="✨"
          title={local ? t.unavailable.localTitle : t.unavailable.disabledTitle}
          description={
            local
              ? t.unavailable.localDescription
              : (vm.serverSoon ?? t.unavailable.disabledDescription)
          }
          action={
            local ? undefined : (
              <ButtonLink to={vm.settingsPath} variant="secondary">
                {t.unavailable.openSettings}
              </ButtonLink>
            )
          }
        />
      </Screen>
    );
  }

  return (
    <Screen title={title} subtitle={t.subtitle} actions={toolsLink}>
      {nanoNotice}
      {vm.entries.length > 0 && (
        <Row justify="end">
          <Button
            variant="secondary"
            size="small"
            onClick={vm.newConversation}
            disabled={vm.busy || vm.loading}
          >
            {t.newConversation}
          </Button>
        </Row>
      )}
      {vm.historyError && <Banner tone="warning">{t.errors.history}</Banner>}
      <ChatLayout
        composer={
          <>
            {vm.entries.length === 0 && (
              <QuickReplies
                label={t.suggestionsLabel}
                items={vm.suggestions}
                onSelect={vm.suggestion}
                disabled={vm.busy || vm.loading}
              />
            )}
            <ChatComposer
              label={t.composerLabel}
              placeholder={t.placeholder}
              value={vm.draft}
              onChange={vm.setDraft}
              onSubmit={vm.send}
              sendLabel={t.send}
              disabled={vm.busy || vm.loading}
              secondaryAction={
                vm.busy ? (
                  <Button variant="ghost" size="small" onClick={vm.stop}>
                    {t.stop}
                  </Button>
                ) : undefined
              }
            />
            <Text variant="muted">{t.disclaimer}</Text>
          </>
        }
      >
        {vm.loading ? (
          <Loading label={t.typing} />
        ) : vm.entries.length === 0 ? (
          <EmptyState icon="✨" title={t.emptyTitle} description={t.emptyDescription} />
        ) : null}
        <ChatMessageList label={t.conversationLabel} scrollKey={vm.scrollKey}>
          {vm.entries.map((entry) => {
            if (entry.kind === 'tool') {
              return (
                <ToolCallCard
                  key={entry.id}
                  title={vm.toolTitle(entry)}
                  name={entry.name}
                  status={entry.status}
                  statusLabel={vm.toolStatus(entry)}
                  argsLabel={t.tool.args}
                  args={vm.formatArgs(entry.args)}
                  resultLabel={t.tool.result}
                  result={entry.result}
                  actions={
                    entry.status === 'awaiting' ? (
                      <>
                        <Button size="small" onClick={() => vm.answer(entry.callId, true)}>
                          {t.tool.confirm}
                        </Button>
                        <Button
                          size="small"
                          variant="secondary"
                          onClick={() => vm.answer(entry.callId, false)}
                        >
                          {t.tool.reject}
                        </Button>
                      </>
                    ) : undefined
                  }
                />
              );
            }
            return (
              <ChatBubble
                key={entry.id}
                role={entry.kind === 'user' ? 'user' : 'assistant'}
                author={entry.kind === 'user' ? t.you : t.assistant}
                tone={entry.kind === 'error' ? 'error' : 'normal'}
                source={
                  entry.kind === 'assistant' && entry.source
                    ? vm.responseSource(entry.source)
                    : undefined
                }
              >
                {entry.text}
                {entry.kind === 'error' && entry.actions?.length ? (
                  <ChatErrorActions items={entry.actions} />
                ) : null}
              </ChatBubble>
            );
          })}
          {vm.typing && <TypingIndicator label={t.typing} />}
        </ChatMessageList>
      </ChatLayout>
    </Screen>
  );
}
