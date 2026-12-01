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
  return (
    <PanelGrid>
      <Card>
        <Stack gap={3}>
          <Title level={2}>{t.review.title}</Title>
          <Text variant="small">{t.review.hint}</Text>
          <SwitchField
            label={t.review.enabled}
            checked={review.enabledOnAccount}
            disabled={!vm.enabled}
            onChange={review.setEnabled}
          />
          {vm.enabled && review.status && <Text live>{review.status}</Text>}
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
                  <Text>{t.review.failed(progress.failed)}</Text>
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
              {!queue.paused &&
                review.ready &&
                (progress.failed > 0 || progress.phase === 'scanError') && (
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
      <Sheet
        open={confirm && !review.cloudDisabled && !review.cloudAllowed}
        onClose={() => setConfirm(false)}
        title={t.review.confirmTitle}
        closeLabel={t.nano.photosCancel}
      >
        <Text>{t.review.confirmDescription}</Text>
        <Text variant="small">{t.nano.photosConfirmScope}</Text>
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
            {t.nano.photosConfirmAllow}
          </Button>
        </Row>
      </Sheet>
    </PanelGrid>
  );
}
