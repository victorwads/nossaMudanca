import { useState } from 'react';
import { Button } from '@design/buttons';
import { Card, Collapsible, Row, Stack } from '@design/containers';
import { Banner, ProgressBar } from '@design/feedback';
import { SwitchField } from '@design/forms';
import { List, ListItem } from '@design/lists';
import { Sheet } from '@design/overlays';
import { Text, Title } from '@design/typography';
import type { useAiSettingsPanelViewModel } from './AiSettingsPanel.viewmodel';

type Panel = ReturnType<typeof useAiSettingsPanelViewModel>;

export function PhotoQueueSettings({
  photos,
  t,
}: {
  photos: Panel['photos'];
  t: Panel['t']['nano'];
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { cloud, failures } = photos;
  return (
    <Card>
      <Stack gap={3}>
        <Stack gap={1}>
          <Title level={2}>{t.photosTitle}</Title>
          <Text variant="small">{t.photosHint}</Text>
        </Stack>
        <Stack gap={2}>
          {photos.statusLine && <Text live>{photos.statusLine}</Text>}
          {photos.max > 0 && (
            <ProgressBar
              label={t.photosTitle}
              value={photos.value}
              max={photos.max}
              valueText={photos.progressText}
            />
          )}
          {failures && (
            <>
              <Banner tone="warning">
                <Stack gap={1}>
                  <Text variant="strong">{failures.summary}</Text>
                  {failures.retry && <Text>{failures.retry}</Text>}
                  {failures.autoRetry && <Text>{t.photosAutoRetry}</Text>}
                </Stack>
              </Banner>
              <Collapsible title={t.photosFailureDetails}>
                {failures.items.length > 0 ? (
                  <List label={t.photosFailureDetails}>
                    {failures.items.map((item) => (
                      <ListItem key={item.key} title={item.label} subtitle={item.reason} wrapText />
                    ))}
                  </List>
                ) : (
                  failures.reasons.map((reason) => <Text key={reason}>{reason}</Text>)
                )}
              </Collapsible>
            </>
          )}
          {photos.canControl && (
            <Row>
              {photos.canRetry && (
                <Button variant="secondary" onClick={photos.retryNow}>
                  {t.photosRetryNow}
                </Button>
              )}
              <Button variant="ghost" onClick={photos.toggle}>
                {photos.toggleLabel}
              </Button>
            </Row>
          )}
        </Stack>
        <SwitchField
          label={t.photosCloudLabel}
          description={cloud.description}
          checked={cloud.allowed}
          disabled={cloud.disabled}
          onChange={(value) => {
            if (value) setConfirmOpen(true);
            else cloud.toggle(false);
          }}
        />
      </Stack>
      <Sheet
        open={confirmOpen && !cloud.disabled && !cloud.allowed}
        onClose={() => setConfirmOpen(false)}
        title={t.photosConfirmTitle}
        closeLabel={t.photosCancel}
      >
        <Text>{t.photosConfirmDescription}</Text>
        <Text variant="small">{t.photosConfirmScope}</Text>
        <Row justify="end">
          <Button variant="secondary" autoFocus onClick={() => setConfirmOpen(false)}>
            {t.photosCancel}
          </Button>
          <Button
            onClick={() => {
              setConfirmOpen(false);
              cloud.toggle(true);
            }}
          >
            {t.photosConfirmAllow}
          </Button>
        </Row>
      </Sheet>
    </Card>
  );
}
