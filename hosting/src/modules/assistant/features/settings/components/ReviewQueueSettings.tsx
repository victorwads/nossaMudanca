import { useState } from 'react';
import { Button, ButtonLink } from '@design/buttons';
import { Card, PanelGrid, Row, Stack } from '@design/containers';
import { FailureDetails, ProgressBar } from '@design/feedback';
import { SelectField, SwitchField } from '@design/forms';
import { Text, Title } from '@design/typography';
import type { useAiSettingsPanelViewModel } from './AiSettingsPanel.viewmodel';
import { CloudConsentSheet } from './CloudConsentSheet';

export function ReviewQueueSettings({
  vm,
}: {
  vm: ReturnType<typeof useAiSettingsPanelViewModel>;
}) {
  const { review, t } = vm;
  const [confirm, setConfirm] = useState(false);
  const [cleared, setCleared] = useState(false);
  const clearErrors = (retry: boolean) => {
    setCleared(true);
    review.clearErrors(retry);
  };
  const { progress } = review;
  const canRetry =
    !review.paused && review.ready && (progress.failed > 0 || review.state.phase === 'scanError');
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
          <SwitchField
            label={t.review.allBoxesLabel}
            description={t.review.allBoxesDescription}
            checked={review.allBoxes}
            disabled={!vm.enabled || !review.enabledOnAccount}
            onChange={review.setAllBoxes}
          />
          {vm.enabled && <Text live>{review.status}</Text>}
          {cleared && progress.failed === 0 && (
            <Text variant="small" live>
              {t.mediaErrors.cleared}
            </Text>
          )}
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
            <FailureDetails
              summary={t.review.failed(progress.failed)}
              hints={[
                ...(review.exhausted > 0 ? [t.review.exhausted(review.exhausted)] : []),
                ...(review.ready && !review.paused && review.state.retryAt !== null
                  ? [t.nano.photosAutoRetry]
                  : []),
              ]}
              detailsTitle={t.review.failureDetails}
              items={review.failures}
              onRetry={() => clearErrors(true)}
              onClear={() => clearErrors(false)}
              retryLabel={t.mediaErrors.clearAndRetry}
              clearLabel={t.mediaErrors.clearErrors}
              retryDisabled={!canRetry}
              {...(review.conversationLink
                ? { link: { to: review.conversationLink, label: t.review.openConversation } }
                : {})}
            />
          )}
          {review.canControl && (
            <Row>
              <Button variant="ghost" onClick={review.toggle}>
                {review.paused ? t.resume : t.pause}
              </Button>
              {review.conversationLink && progress.failed === 0 && (
                <ButtonLink variant="ghost" to={review.conversationLink}>
                  {t.review.openConversation}
                </ButtonLink>
              )}
            </Row>
          )}
        </Stack>
      </Card>
      <Stack gap={4}>
        <Card>
          <Stack gap={2}>
            <Title level={2}>{t.review.modelTitle}</Title>
            <SelectField
              label={t.review.providerLabel}
              value={review.provider}
              options={review.providerOptions}
              onChange={review.setProvider}
            />
            <Text variant="small">{t.review.modelHint}</Text>
          </Stack>
        </Card>
        <Card>
          <Stack gap={2}>
            <Title level={2}>{t.review.cloudTitle}</Title>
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
      <CloudConsentSheet
        open={confirm && !review.cloudDisabled && !review.cloudAllowed}
        onClose={() => setConfirm(false)}
        title={review.confirmTitle}
        description={review.confirmDescription}
        scope={t.nano.photosConfirmScope}
        cancelLabel={t.nano.photosCancel}
        allowLabel={t.review.confirmAllow}
        onAllow={() => {
          setConfirm(false);
          review.setCloud(true);
        }}
      />
    </PanelGrid>
  );
}
