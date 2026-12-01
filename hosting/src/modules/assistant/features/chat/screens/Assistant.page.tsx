import { Button, ButtonLink } from '@design/buttons';
import {
  ChatAutoRead,
  ChatBubble,
  ChatComposer,
  ChatErrorActions,
  ChatLayout,
  ChatMessageList,
  ChatMicrophone,
  ChatReadAloud,
  ChatVoiceFeedback,
  ChatVoiceOptions,
  QuickReplies,
  ToolActivityRow,
  TypingIndicator,
} from '@design/chat';
import { Row, Screen } from '@design/containers';
import { Badge, Banner, EmptyState, Loading } from '@design/feedback';
import { Icon, Text } from '@design/typography';
import { useTranslation } from '@/shared/i18n';
import { NanoAvailabilityNotice } from '../../nano/components/NanoAvailabilityNotice';
import { toolPaths } from '../../tools/paths';
import { useAssistantViewModel } from './Assistant.viewmodel';
import { ConversationHistory } from './ConversationHistory';
import { ChatToolMedia } from './ChatToolMedia';
import { ChatToolEntities } from './ChatToolEntities';

/** Aba Assistente (Beta): chat com a IA usando as ferramentas do app. */
export function AssistantPage() {
  const vm = useAssistantViewModel();
  const { t, voice } = vm;
  const { scoped: tools } = useTranslation((translation) => translation.assistant.tools);
  const toolsLink = (
    <ButtonLink to={toolPaths.reference} variant="subtle">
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
  const historyTitle = vm.history.items.find(({ id }) => id === vm.history.routeId);
  const subtitle = historyTitle
    ? (historyTitle.title ?? historyTitle.automaticTitle ?? t.history.untitled)
    : undefined;
  const historyActions = vm.history.repository && (
    <ConversationHistory
      t={t}
      history={vm.history}
      locale={vm.locale}
      busy={vm.busy}
      newConversation={vm.newConversation}
      openConversation={vm.openConversation}
      allowCreate={vm.availability === 'ready'}
    />
  );

  if (vm.availability !== 'ready' && (!vm.history.repository || !vm.history.routeId)) {
    const local = vm.availability === 'local';
    return (
      <Screen title={title} actions={historyActions}>
        <EmptyState
          icon={<Icon name="message-circle" size={28} />}
          title={local ? t.unavailable.localTitle : t.unavailable.disabledTitle}
          description={
            local
              ? t.unavailable.localDescription
              : (vm.serverSoon ?? t.unavailable.disabledDescription)
          }
          action={
            local ? undefined : (
              <ButtonLink to={vm.settingsPath}>{t.unavailable.openSettings}</ButtonLink>
            )
          }
        />
        {nanoNotice}
        <Row>{toolsLink}</Row>
      </Screen>
    );
  }

  return (
    <Screen
      title={title}
      subtitle={subtitle}
      actions={
        <>
          {voice.readerSupported && (
            <ChatAutoRead
              label={t.voice.auto}
              enabled={voice.auto}
              onToggle={() => voice.toggleAuto()}
            />
          )}
          {historyActions}
        </>
      }
    >
      {vm.history.writeError && <Banner tone="warning">{t.history.writeError}</Banner>}
      {vm.history.currentState === 'error' && (
        <Banner tone="warning">
          <Row justify="between">
            {t.history.openError}
            <Button variant="secondary" onClick={vm.history.reload}>
              {t.history.retry}
            </Button>
          </Row>
        </Banner>
      )}
      {vm.history.currentState === 'missing' && <Banner tone="warning">{t.history.missing}</Banner>}
      <ChatLayout
        composer={
          <>
            {vm.entries.length === 0 && (
              <QuickReplies
                label={t.suggestionsLabel}
                items={vm.suggestions}
                onSelect={vm.suggestion}
                disabled={vm.busy || vm.loading || !vm.canSend || voice.dictating}
              />
            )}
            <ChatComposer
              label={t.composerLabel}
              placeholder={t.placeholder}
              value={vm.draft}
              onChange={vm.setDraft}
              onSubmit={vm.send}
              sendLabel={t.send}
              disabled={vm.busy || vm.loading || !vm.canSend || voice.dictating}
              secondaryAction={
                vm.busy ? (
                  <Button variant="ghost" size="small" onClick={vm.stop}>
                    {t.stop}
                  </Button>
                ) : voice.microphoneSupported ? (
                  <ChatMicrophone
                    label={t.voice.holdHint}
                    active={voice.dictating}
                    disabled={vm.loading || !vm.canSend}
                    onStart={() => voice.startDictation()}
                    onRelease={vm.sendDictation}
                    onCancel={voice.cancelDictation}
                    onHint={voice.hintDictation}
                  />
                ) : undefined
              }
            />
            <ChatVoiceFeedback
              status={voice.status}
              partial={voice.partial}
              active={voice.dictating}
            />
            {voice.playbackNotice && <Banner tone="warning">{voice.playbackNotice}</Banner>}
            {!voice.readerSupported && <Text variant="small">{t.voice.playbackUnsupported}</Text>}
            <Text variant="small">{t.disclaimer}</Text>
          </>
        }
      >
        {vm.loading ? (
          <Loading label={t.history.loading} />
        ) : vm.canSend && vm.entries.length === 0 ? (
          <EmptyState
            icon={<Icon name="message-circle" size={28} />}
            title={t.emptyTitle}
            description={t.emptyDescription}
          />
        ) : null}
        <ChatMessageList label={t.conversationLabel} scrollKey={vm.scrollKey}>
          {vm.entries.map((entry) => {
            if (entry.kind === 'tool') {
              if (entry.entities?.length)
                return <ChatToolEntities key={entry.id} entities={entry.entities} />;
              const featured =
                entry.name === 'assistant_show_image' || entry.name === 'assistant_show_audio';
              if (featured && entry.media?.length)
                return (
                  <ChatToolMedia
                    key={entry.id}
                    media={entry.media}
                    featured
                    resolveMedia={vm.resolveMedia}
                  />
                );
              const media = entry.media?.length ? (
                <ChatToolMedia
                  media={entry.media}
                  featured={false}
                  resolveMedia={vm.resolveMedia}
                />
              ) : null;
              return (
                <ToolActivityRow
                  key={entry.id}
                  {...vm.toolPresentation(entry)}
                  name={entry.name}
                  status={entry.status}
                  argsLabel={t.tool.args}
                  args={vm.formatArgs(entry.args)}
                  resultLabel={t.tool.result}
                  result={entry.result}
                  preview={media}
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
                action={
                  entry.kind === 'assistant' && voice.canRead(entry.id, entry.text) ? (
                    <ChatReadAloud
                      readLabel={t.voice.read}
                      stopLabel={t.voice.stop}
                      disabled={voice.dictating}
                      playing={voice.playing === entry.id}
                      onToggle={() => voice.toggleRead(entry.id, entry.text)}
                    />
                  ) : undefined
                }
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
      {nanoNotice}
      <Row justify="between">
        {toolsLink}
        {voice.readerSupported && (
          <ChatVoiceOptions
            label={t.voice.preferredVoice}
            triggerLabel={t.voice.options}
            closeLabel={t.voice.close}
            options={[{ value: '', label: t.voice.defaultVoice }, ...voice.ptVoices]}
            value={voice.preferredVoice}
            onChange={(uri) => voice.chooseVoice(uri)}
            hint={
              voice.preferredMissing
                ? t.voice.voiceUnavailable
                : !voice.ptVoices.length
                  ? t.voice.noPtVoices
                  : undefined
            }
          />
        )}
      </Row>
    </Screen>
  );
}
