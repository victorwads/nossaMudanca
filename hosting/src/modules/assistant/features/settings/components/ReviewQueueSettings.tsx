import { useState } from 'react';
import { Button } from '@design/buttons';
import { Card, Collapsible, PanelGrid, Row, Stack } from '@design/containers';
import { Banner, ProgressBar } from '@design/feedback';
import { SwitchField } from '@design/forms';
import { List, ListItem } from '@design/lists';
import { Sheet } from '@design/overlays';
import { Text, Title } from '@design/typography';
import type { useAiSettingsPanelViewModel } from './AiSettingsPanel.viewmodel';

export function ReviewQueueSettings({
  vm,
}: {
  vm: ReturnType<typeof useAiSettingsPanelViewModel>;
}) {
  const { review, t } = vm;
  const [confirm, setConfirm] = useState(false);
  const { queue } = review;
  const { progress } = queue;
  const canRetry =
    !queue.paused &&
    review.ready &&
    progress.phase !== 'processing' &&
    (progress.failed > 0 || progress.phase === 'scanError');
  const provider = vm.providerOptions.find((option) => option.value === vm.provider)?.label;
  return (
    <PanelGrid>
      <Card>
        <Stack gap={3}>
          <Stack gap={1}>
            <Title level={2}>{t.review.title}</Title>
            <Text variant="small">{t.review.hint}</Text>
          </Stack>
          <SwitchField
            label={t.review.enabled}
            description={t.review.activationHint}
            checked={review.enabledOnAccount}
            disabled={!vm.enabled}
            onChange={review.setEnabled}
          />
          {vm.enabled && <Text live>{review.status}</Text>}
          {review.showMediaLinks && (
            <Row>
              {vm.tabs
                .filter(({ id }) => id === 'images' || id === 'audio')
                .map((tab) => (
                  <Button key={tab.id} variant="secondary" onClick={tab.onSelect}>
                    {tab.label}
                  </Button>
                ))}
            </Row>
          )}
          {review.enabled && progress.total > 0 && (
            <ProgressBar
              label={t.review.title}
              value={progress.processed}
              max={progress.total}
              valueText={review.progressText}
            />
          )}
          {review.enabled && progress.failed > 0 && (
            <>
              <Banner tone="warning">
                <Stack gap={1}>
                  <Text variant="strong">{t.review.failed(progress.failed)}</Text>
                  {progress.exhausted > 0 && <Text>{t.review.exhausted(progress.exhausted)}</Text>}
                  {review.ready && !queue.paused && progress.retryAt !== null && (
                    <Text>{t.nano.photosAutoRetry}</Text>
                  )}
                </Stack>
              </Banner>
              <Collapsible title={t.review.failureDetails}>
                <List label={t.review.failureDetails}>
                  {review.failures.map(({ path, label, message }) => (
                    <ListItem key={path} title={label} subtitle={message} wrapText />
                  ))}
                </List>
              </Collapsible>
            </>
          )}
          {queue.canControl && (
            <Row>
              {canRetry && (
                <Button variant="secondary" onClick={queue.retryNow}>
                  {t.nano.photosRetryNow}
                </Button>
              )}
              <Button variant="ghost" onClick={queue.toggle}>
                {queue.paused ? t.resume : t.pause}
              </Button>
            </Row>
          )}
        </Stack>
      </Card>
      <Stack gap={4}>
        <Card>
          <Stack gap={2}>
            <Title level={2}>{t.review.modelTitle}</Title>
            {provider && <Text variant="strong">{provider}</Text>}
            <Text variant="small">{t.review.modelHint}</Text>
            {review.modelBlocked && (
              <Row>
                {vm.tabs
                  .filter(({ id }) => id === 'general')
                  .map((tab) => (
                    <Button key={tab.id} variant="secondary" onClick={tab.onSelect}>
                      {t.openGeneral}
                    </Button>
                  ))}
              </Row>
            )}
          </Stack>
        </Card>
        <Card>
          <Stack gap={2}>
            <Title level={2}>{t.cloudTitle}</Title>
            <SwitchField
              label={t.review.cloudLabel}
              description={review.cloudDescription}
              checked={review.cloudAllowed}
              disabled={review.cloudDisabled}
              onChange={(value) => {
                if (value) setConfirm(true);
                else review.setCloud(false);
              }}
            />
          </Stack>
        </Card>
      </Stack>
      <Sheet
        open={confirm && !review.cloudDisabled && !review.cloudAllowed}
        onClose={() => setConfirm(false)}
        title={t.review.confirmTitle}
        description={t.review.confirmDescription}
        closeLabel={t.nano.photosCancel}
        footer={
          <Row justify="end">
            <Button variant="secondary" autoFocus onClick={() => setConfirm(false)}>
              {t.nano.photosCancel}
            </Button>
            <Button
              onClick={() => {
                setConfirm(false);
                review.setCloud(true);
              }}
            >
              {t.review.confirmAllow}
            </Button>
          </Row>
        }
      >
        <Text variant="small">{t.nano.photosConfirmScope}</Text>
      </Sheet>
    </PanelGrid>
  );
}
