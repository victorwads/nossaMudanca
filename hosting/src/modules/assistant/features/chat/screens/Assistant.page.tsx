import { Button, ButtonLink } from '@design/buttons';
import {
  ChatAutoRead,
  ChatBubble,
  ChatClosedNotice,
  ChatComposer,
  ChatComposerToolbar,
  ChatUsageRing,
  ChatErrorActions,
  ChatLayout,
  ChatMarkdown,
  ChatMessageList,
  ChatMicrophone,
  ChatReadAloud,
  ChatVoiceFeedback,
  ChatOptions,
  QuickReplies,
  ToolActivityGroup,
  ToolActivityRow,
  TypingIndicator,
} from '@design/chat';
import { Row, Screen, Stack } from '@design/containers';
import { Badge, Banner, EmptyState, Loading } from '@design/feedback';
import { RangeField, SelectField } from '@design/forms';
import { Icon, Text } from '@design/typography';
import { useTranslation } from '@/shared/i18n';
import { NanoAvailabilityNotice } from '../../nano/components/NanoAvailabilityNotice';
import { toolPaths } from '../../tools/paths';
import { useAssistantViewModel } from './Assistant.viewmodel';
import { ConversationHistory } from './ConversationHistory';
import type { ChatEntry } from '../models/chatEntry';
import { chatTimeline } from './chatTimeline';
import { ChatToolPresentation } from './ChatToolPresentation';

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
    <>
      {t.title} <Badge tone="neutral">{t.beta}</Badge>
    </>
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

  const modelSelector = (
    <ChatOptions
      variant="selector"
      label={vm.model.routeLabel}
      title={t.nextModel.title}
      accessibleLabel={t.nextModel.trigger(vm.model.routeLabel)}
      closeLabel={t.voice.close}
      disabled={vm.busy || voice.dictating}
    >
      <Stack>
        <SelectField
          label={t.nextModel.title}
          value={vm.model.selected}
          options={vm.model.options}
          onChange={(value) => vm.model.select(value)}
        />
        <Text variant="strong">{vm.model.summary}</Text>
        {vm.model.detail && <Text variant="muted">{vm.model.detail}</Text>}
        {vm.model.selected === 'gemini-nano-local' && nanoNotice}
      </Stack>
    </ChatOptions>
  );

  if (vm.availability !== 'ready' && (!vm.history.repository || !vm.history.routeId)) {
    const local = vm.availability === 'local';
    return (
      <Screen
        title={title}
        actions={
          <>
            {vm.availability === 'server-soon' && modelSelector}
            {historyActions}
          </>
        }
      >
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
    <Screen title={title} subtitle={subtitle} actions={historyActions}>
      {vm.destructiveApproval && (
        <Banner tone="warning">
          <Row justify="between">
            {t.tool.autoApprovalActive}
            <Button size="small" variant="secondary" onClick={vm.revokeDestructiveApproval}>
              {t.tool.stopAutoApproval}
            </Button>
          </Row>
        </Banner>
      )}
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
            {vm.canSend && !vm.loading && vm.entries.length === 0 && vm.suggestions.length > 0 && (
              <QuickReplies
                label={t.suggestionsLabel}
                description={t.nextModel.suggestionHint}
                items={vm.suggestions}
                onSelect={vm.suggestion}
                disabled={vm.busy || voice.dictating}
              />
            )}
            {vm.canSend && (
              <ChatVoiceFeedback
                status={voice.status}
                partial={voice.partial}
                active={voice.dictating}
              />
            )}
            {voice.playbackNotice && <Banner tone="warning">{voice.playbackNotice}</Banner>}
            <ChatComposerToolbar notice={t.disclaimer}>
              {vm.availability !== 'disabled' && modelSelector}
              <ChatOptions label={t.options} title={t.optionsTitle} closeLabel={t.voice.close}>
                <Stack>
                  {voice.readerSupported ? (
                    <>
                      <SelectField
                        label={t.voice.preferredVoice}
                        options={[{ value: '', label: t.voice.defaultVoice }, ...voice.ptVoices]}
                        value={voice.preferredVoice}
                        onChange={(uri) => voice.chooseVoice(uri)}
                      />
                      {voice.preferredMissing || !voice.ptVoices.length ? (
                        <Text variant="muted">
                          {voice.preferredMissing ? t.voice.voiceUnavailable : t.voice.noPtVoices}
                        </Text>
                      ) : null}
                      <RangeField
                        label={t.voice.rate}
                        {...voice.rateRange}
                        value={voice.rate}
                        valueText={voice.rateText}
                        accessibleValueText={t.voice.rateSpoken(
                          voice.rate.toLocaleString(vm.locale),
                        )}
                        scale={{
                          minLabel: t.voice.rateValue(
                            voice.rateRange.min.toLocaleString(vm.locale),
                          ),
                          maxLabel: t.voice.rateValue(
                            voice.rateRange.max.toLocaleString(vm.locale),
                          ),
                        }}
                        description={t.voice.rateStep(
                          voice.rateRange.step.toLocaleString(vm.locale),
                        )}
                        reset={{ label: t.voice.normalRate, value: 1 }}
                        onChange={(value) => voice.changeRate(value)}
                      />
                    </>
                  ) : (
                    <Text variant="muted">{t.voice.playbackUnsupported}</Text>
                  )}
                  {nanoNotice}
                  <Row>{toolsLink}</Row>
                </Stack>
              </ChatOptions>
              {vm.tokenBudget.visible && (
                <ChatUsageRing
                  key={vm.history.routeId ?? 'draft'}
                  label={t.tokenBudget.label}
                  value={vm.tokenBudget.total}
                  max={vm.tokenBudget.limit}
                  total={vm.tokenBudget.text}
                  details={vm.tokenBudget.details}
                  warning={vm.tokenBudget.near}
                  nearLabel={vm.tokenBudget.reached ? t.tokenBudget.reached : t.tokenBudget.near}
                  note={vm.tokenBudget.usage.estimated ? t.tokenBudget.estimated : undefined}
                />
              )}
            </ChatComposerToolbar>
            {vm.tokenBudget.reached && (
              <Banner tone="warning">
                <Row justify="between">
                  <Text>{t.tokenBudget.reached}</Text>
                  <Button size="small" onClick={vm.newConversation} disabled={vm.busy}>
                    {t.tokenBudget.newConversation}
                  </Button>
                </Row>
              </Banner>
            )}
            {vm.canSend || vm.busy || vm.closed ? (
              <ChatComposer
                label={t.composerLabel}
                placeholder={vm.closed ? t.closed : t.placeholder}
                inputDisabled={vm.closed}
                value={vm.draft}
                onChange={vm.setDraft}
                onSubmit={vm.send}
                sendLabel={t.send}
                disabled={vm.busy || vm.loading || !vm.canSend || vm.closed || voice.dictating}
                stop={vm.busy ? { label: t.stop, onClick: vm.stop } : undefined}
                secondaryAction={
                  <>
                    {voice.readerSupported && (
                      <ChatAutoRead
                        label={t.voice.auto}
                        enabled={voice.auto}
                        onToggle={() => voice.toggleAuto()}
                      />
                    )}
                    {voice.microphoneSupported && (
                      <ChatMicrophone
                        label={t.voice.holdHint}
                        active={voice.dictating}
                        disabled={vm.loading || vm.busy || vm.closed}
                        onStart={() => voice.startDictation()}
                        onRelease={vm.sendDictation}
                        onCancel={voice.cancelDictation}
                        onHint={voice.hintDictation}
                      />
                    )}
                  </>
                }
              />
            ) : (
              vm.availability !== 'ready' && (
                <Banner tone="info">
                  <Row justify="between">
                    {t.readOnly}
                    <ButtonLink to={vm.settingsPath} variant="secondary">
                      {t.unavailable.openSettings}
                    </ButtonLink>
                  </Row>
                </Banner>
              )
            )}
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
        <ChatMessageList
          key={vm.history.routeId ?? 'draft'}
          label={t.conversationLabel}
          scrollKey={vm.scrollKey}
        >
          {chatTimeline(vm.entries).map((entry) => {
            if (entry.kind === 'references') {
              return (
                <ChatToolPresentation
                  key={entry.id}
                  label={t.references}
                  items={entry.items}
                  resolveMedia={vm.resolveMedia}
                />
              );
            }
            if (entry.kind === 'tool-group') {
              return (
                <ToolActivityGroup
                  key={entry.id}
                  title={t.tool.actions(entry.actions.length)}
                  summary={entry.boxes > 0 ? t.tool.boxesFound(entry.boxes) : undefined}
                >
                  {entry.actions.map((action) => (
                    <AssistantToolActivity key={action.id} entry={action} vm={vm} />
                  ))}
                </ToolActivityGroup>
              );
            }
            if (entry.kind === 'tool')
              return <AssistantToolActivity key={entry.id} entry={entry} vm={vm} />;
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
                {entry.kind === 'assistant' && entry.highlight ? (
                  <>
                    <ChatMarkdown text={entry.highlight.before} />
                    <ChatToolPresentation
                      label={t.references}
                      inline
                      items={entry.highlight.items}
                      resolveMedia={vm.resolveMedia}
                    />
                    <ChatMarkdown text={entry.highlight.after} />
                  </>
                ) : entry.kind === 'assistant' ? (
                  <ChatMarkdown text={entry.text} />
                ) : (
                  entry.text
                )}
                {entry.kind === 'error' && (
                  <Stack gap={1}>
                    {entry.actions?.length ? <ChatErrorActions items={entry.actions} /> : null}
                    <Row>
                      <Button
                        size="small"
                        variant="secondary"
                        disabled={!vm.canRetryQuestion(entry.id)}
                        onClick={() => vm.retryQuestion(entry.id)}
                      >
                        {t.errors.retry}
                      </Button>
                    </Row>
                  </Stack>
                )}
              </ChatBubble>
            );
          })}
          {vm.typing && (
            <TypingIndicator label={vm.model.flex ? t.nextModel.flexWaiting : t.typing} />
          )}
          {vm.closed && (
            <ChatClosedNotice
              action={
                <Button size="small" onClick={vm.newConversation}>
                  {t.newConversation}
                </Button>
              }
            >
              {t.closed}
            </ChatClosedNotice>
          )}
        </ChatMessageList>
      </ChatLayout>
    </Screen>
  );
}

function AssistantToolActivity({
  entry,
  vm,
}: {
  entry: Extract<ChatEntry, { kind: 'tool' }>;
  vm: ReturnType<typeof useAssistantViewModel>;
}) {
  const { t } = vm;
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
      actions={
        entry.status === 'awaiting' ? (
          <>
            <Button size="small" onClick={() => vm.answer(entry.callId, 'accept')}>
              {t.tool.confirm}
            </Button>
            <Button
              size="small"
              variant="secondary"
              onClick={() => vm.answer(entry.callId, 'decline')}
            >
              {t.tool.reject}
            </Button>
            <Button
              size="small"
              variant="subtle"
              onClick={() => vm.answer(entry.callId, 'approve-conversation')}
            >
              {t.tool.confirmAll}
            </Button>
          </>
        ) : undefined
      }
    />
  );
}
