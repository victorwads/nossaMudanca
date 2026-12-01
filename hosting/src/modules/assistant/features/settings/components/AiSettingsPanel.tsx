import { Button } from '@design/buttons';
import { Card, Collapsible, Row, Stack } from '@design/containers';
import { Banner, Loading, ProgressBar } from '@design/feedback';
import { SelectField, SwitchField } from '@design/forms';
import { TabBar } from '@design/navigation';
import { Text } from '@design/typography';
import { NanoAvailabilityNotice } from '../../nano/components/NanoAvailabilityNotice';
import { useAiSettingsPanelViewModel } from './AiSettingsPanel.viewmodel';
import { MediaQueueSettings } from './MediaQueueSettings';

/** Seção "IA" das configurações: interruptores, provedor, fila de embeddings e consumo. */
export function AiSettingsPanel() {
  const vm = useAiSettingsPanelViewModel();
  if (!vm.available) return <Text variant="muted">{vm.t.unavailable}</Text>;
  return (
    <Stack gap={3}>
      <SwitchField
        label={vm.t.enabledLabel}
        description={vm.t.enabledDescription}
        checked={vm.enabled}
        onChange={vm.setEnabled}
      />
      <TabBar label={vm.t.sectionsLabel} items={vm.tabs} />
      {vm.section === 'general' && (
        <>
          <Stack gap={1}>
            <SelectField
              label={vm.t.providerLabel}
              value={vm.provider}
              options={vm.providerOptions}
              onChange={vm.setProvider}
            />
            <Text variant="small">{vm.t.providerHint}</Text>
          </Stack>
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
      {vm.section === 'search' && (
        <>
          <SwitchField
            label={vm.t.embeddingsLabel}
            description={vm.embeddingsDescription}
            checked={vm.embeddingsOn}
            disabled={vm.embeddingsDisabled}
            onChange={vm.setEmbeddings}
          />
          {vm.needsDownload && (
            <Banner tone="warning">
              <Stack gap={2}>
                {vm.downloadNeededText}
                <Button variant="secondary" size="small" onClick={vm.download}>
                  {vm.downloadLabel}
                </Button>
              </Stack>
            </Banner>
          )}
          {vm.modelLine && <Text variant="small">{vm.modelLine}</Text>}
          {vm.modelProgress && (
            <ProgressBar
              label={vm.t.embeddingsLabel}
              value={vm.modelProgress.value}
              max={vm.modelProgress.max}
            />
          )}
          {vm.queue.visible && (
            <Card>
              <Stack gap={2}>
                <Text variant="strong">{vm.t.queueTitle}</Text>
                <ProgressBar
                  label={vm.t.queueTitle}
                  value={vm.queue.value}
                  max={vm.queue.max}
                  valueText={vm.queue.progressText}
                />
                <Text variant="small">{vm.queue.statusLine}</Text>
                <Row gap={2}>
                  <Button
                    variant="secondary"
                    size="small"
                    disabled={!vm.queue.canControl}
                    onClick={vm.queue.toggle}
                  >
                    {vm.queue.toggleLabel}
                  </Button>
                  <Button
                    variant="subtle"
                    size="small"
                    disabled={vm.queue.reindexDisabled}
                    onClick={vm.queue.reindex}
                  >
                    {vm.t.reindex}
                  </Button>
                </Row>
              </Stack>
            </Card>
          )}
        </>
      )}
      {vm.section !== 'search' && (
        <>
          {vm.nano.notice && <NanoAvailabilityNotice kind={vm.nano.notice} />}
          <Card>
            <Stack gap={2}>
              <Text variant="strong">{vm.t.providerNano}</Text>
              <Text variant="small">{vm.nano.line}</Text>
              {vm.nano.error && <Banner tone="warning">{vm.t.nano.downloadError}</Banner>}
              {vm.nano.progress !== null && (
                <ProgressBar label={vm.t.providerNano} value={vm.nano.progress} max={100} />
              )}
              {vm.nano.canDownload && (
                <Button variant="secondary" size="small" onClick={vm.nano.download}>
                  {vm.t.nano.download}
                </Button>
              )}
            </Stack>
          </Card>
        </>
      )}
      {vm.section === 'images' && (
        <MediaQueueSettings key="images" queue={vm.photos} t={vm.photoCopy} />
      )}
      {vm.section === 'audio' && (
        <MediaQueueSettings key="audio" queue={vm.audio} t={vm.audioCopy} />
      )}
    </Stack>
  );
}
