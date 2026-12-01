import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { Button, ButtonLink } from '@design/buttons';
import { Card, Collapsible, PanelGrid, Row, Stack } from '@design/containers';
import { Badge, Banner, Loading, ProgressBar } from '@design/feedback';
import { SelectField, SwitchField } from '@design/forms';
import { TabBar } from '@design/navigation';
import { Icon, Text, Title } from '@design/typography';
import { NanoAvailabilityNotice } from '../../nano/components/NanoAvailabilityNotice';
import { NanoToolsSetup } from '../../nano/components/NanoToolsSetup';
import { useAiSettingsPanelViewModel } from './AiSettingsPanel.viewmodel';
import { OpenAiSettings } from './OpenAiSettings';
import { ReviewQueueSettings } from './ReviewQueueSettings';
import { MediaQueueSettings } from './MediaQueueSettings';

type Panel = ReturnType<typeof useAiSettingsPanelViewModel>;

/** Seção de IA: preferências da conta e acompanhamento do trabalho neste aparelho. */
export function AiSettingsPanel() {
  const vm = useAiSettingsPanelViewModel();
  if (!vm.available) return <Text variant="muted">{vm.t.unavailable}</Text>;
  const media = vm.section === 'images' || vm.section === 'audio';
  const general = vm.tabs.find((tab) => tab.id === 'general');
  return (
    <Stack gap={4}>
      <TabBar label={vm.t.sectionsLabel} items={vm.tabs} variant="segmented" />
      {!vm.enabled && vm.section !== 'general' && general && (
        <Banner>
          <Row justify="between">
            <Text>{vm.t.servicesOff}</Text>
            <Button variant="secondary" onClick={general.onSelect}>
              {vm.t.openGeneral}
            </Button>
          </Row>
        </Banner>
      )}
      {vm.section === 'general' && (
        <>
          <GeneralSettings vm={vm} />
          <OpenAiSettings copy={vm.t.byok} />
          <Collapsible title={vm.usage.title}>
            <Stack gap={2}>
              {vm.usage.loading && <Loading label={vm.t.usageLoading} />}
              {vm.usage.failed && <Banner tone="error">{vm.t.usageError}</Banner>}
              {vm.usage.empty && <Text variant="small">{vm.t.usageEmpty}</Text>}
              {vm.usage.lines.map((line) => (
                <Text key={line} variant="small">
                  {line}
                </Text>
              ))}
            </Stack>
          </Collapsible>
        </>
      )}
      {vm.section === 'search' && <SearchSettings vm={vm} />}
      {vm.section === 'reviews' && <ReviewQueueSettings vm={vm} />}
      {media && (
        <MediaQueueSettings
          key={vm.section}
          queue={vm.section === 'images' ? vm.photos : vm.audio}
          showStatus={vm.enabled}
          t={vm.section === 'images' ? vm.photoCopy : vm.audioCopy}
          cloudTitle={vm.t.cloudTitle}
          localNote={vm.section === 'images' ? vm.t.nano.photosPreparation : undefined}
        />
      )}
      {vm.section !== 'general' && <NanoStatusLink vm={vm} />}
    </Stack>
  );
}

function GeneralSettings({ vm }: { vm: Panel }) {
  return (
    <PanelGrid>
      <Card>
        <Stack gap={4}>
          <Title level={2}>{vm.t.sections.general}</Title>
          <SwitchField
            label={vm.t.enabledLabel}
            description={vm.t.enabledDescription}
            checked={vm.enabled}
            onChange={vm.setEnabled}
          />
          <Stack gap={1}>
            <SelectField
              label={vm.t.providerLabel}
              value={vm.provider}
              options={vm.providerOptions}
              onChange={vm.setProvider}
            />
            <Text variant="small">{vm.t.providerHint}</Text>
          </Stack>
        </Stack>
      </Card>
      <NanoSettings vm={vm} />
    </PanelGrid>
  );
}

function SearchSettings({ vm }: { vm: Panel }) {
  return (
    <PanelGrid>
      <Card>
        <Stack gap={3}>
          <SwitchField
            label={vm.t.embeddingsLabel}
            description={vm.embeddingsDescription}
            checked={vm.embeddingsOn}
            disabled={vm.embeddingsDisabled}
            onChange={vm.setEmbeddings}
          />
          {vm.needsDownload && (
            <Stack gap={2}>
              <Banner tone="warning">{vm.downloadNeededText}</Banner>
              <Row>
                <Button variant="secondary" onClick={vm.download}>
                  {vm.downloadLabel}
                </Button>
              </Row>
            </Stack>
          )}
          {vm.modelLine && (
            <Text variant="small" live>
              {vm.modelLine}
            </Text>
          )}
          {vm.modelProgress && (
            <ProgressBar
              label={vm.t.embeddingsLabel}
              value={vm.modelProgress.value}
              max={vm.modelProgress.max}
            />
          )}
        </Stack>
      </Card>
      {vm.queue.visible && (
        <Card>
          <Stack gap={2}>
            <Title level={2}>{vm.t.queueTitle}</Title>
            <Text live>{vm.needsDownload ? vm.t.indexNeedsDownload : vm.queue.statusLine}</Text>
            {vm.queue.max > 0 && (
              <ProgressBar
                label={vm.t.queueTitle}
                value={vm.queue.value}
                max={vm.queue.max}
                valueText={vm.queue.progressText}
              />
            )}
            {vm.queue.canControl && (
              <Row>
                <Button variant="secondary" onClick={vm.queue.toggle}>
                  {vm.queue.toggleLabel}
                </Button>
                <Button
                  variant="ghost"
                  disabled={vm.queue.reindexDisabled}
                  onClick={vm.queue.reindex}
                >
                  {vm.t.reindex}
                </Button>
              </Row>
            )}
          </Stack>
        </Card>
      )}
    </PanelGrid>
  );
}

function NanoStatusLink({ vm }: { vm: Panel }) {
  return (
    <Row>
      <ButtonLink to={vm.nano.generalLink} variant="ghost">
        {vm.t.nanoSetupLink} <Icon name="chevron-right" size={16} />
      </ButtonLink>
    </Row>
  );
}

function NanoSettings({ vm }: { vm: Panel }) {
  const title = useRef<HTMLHeadingElement>(null);
  const { hash, key } = useLocation();
  useEffect(() => {
    if (hash !== '#gemini-nano') return;
    title.current?.focus({ preventScroll: true });
    title.current?.scrollIntoView({ block: 'start' });
  }, [hash, key]);
  const unavailable = [...new Set(vm.nano.rows.flatMap((row) => (row.detail ? [row.detail] : [])))];
  return (
    <Card>
      <Stack gap={3}>
        <Stack gap={1}>
          <Title level={2} id="gemini-nano" focusRef={title}>
            {vm.t.providerNano}
          </Title>
          <Text variant="small">{vm.t.nanoSetupHint}</Text>
        </Stack>
        {vm.nano.rows.map((row) => (
          <Row key={row.id} gap={2} justify="between">
            <Stack gap={1}>
              <Text variant="strong">{row.label}</Text>
              <Text variant="small" live>
                <Badge tone={row.state === 'available' ? 'primary' : 'neutral'}>{row.short}</Badge>
              </Text>
            </Stack>
            {row.canDownload && (
              <Button variant="secondary" onClick={row.download}>
                {vm.t.nanoDownloadFor(row.label)}
              </Button>
            )}
          </Row>
        ))}
        {vm.nano.progress !== null && (
          <ProgressBar
            label={vm.t.providerNano}
            value={vm.nano.progress}
            max={100}
            {...(vm.nano.progressLine ? { valueText: vm.nano.progressLine } : {})}
          />
        )}
        {vm.nano.error && <Banner tone="warning">{vm.t.nano.downloadError}</Banner>}
        {unavailable.map((detail) => (
          <Text key={detail} variant="small">
            {detail}
          </Text>
        ))}
        {vm.nano.notice === 'chrome-ai-settings' && (
          <NanoAvailabilityNotice kind={vm.nano.notice} embedded />
        )}
        {vm.nano.toolsMissing && <NanoToolsSetup />}
      </Stack>
    </Card>
  );
}
