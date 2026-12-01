import { useState, type ReactNode } from 'react';
import { Button } from '@design/buttons';
import { Card, Collapsible, PanelGrid, Row, Stack } from '@design/containers';
import { Banner, ProgressBar } from '@design/feedback';
import { SwitchField } from '@design/forms';
import { List, ListItem } from '@design/lists';
import { Sheet } from '@design/overlays';
import { Text, Title } from '@design/typography';
import type { mediaQueueSettings } from './mediaQueueSettings.viewmodel';

interface MediaQueueCopy {
  title: string;
  hint: string;
  autoRetry: string;
  failureDetails: string;
  retryNow: string;
  cloudLabel: string;
  confirmTitle: string;
  cancel: string;
  confirmDescription: string;
  confirmScope: string;
  confirmAllow: string;
}
type Queue = ReturnType<typeof mediaQueueSettings> & {
  cloud: {
    allowed: boolean;
    disabled: boolean;
    description: string;
    toggle: (value: boolean) => void;
  };
};

export function MediaQueueSettings({
  queue,
  t,
  setup,
  cloudTitle,
  localNote,
  showStatus,
}: {
  queue: Queue;
  t: MediaQueueCopy;
  setup: ReactNode;
  cloudTitle: string;
  localNote: string | undefined;
  showStatus: boolean;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { cloud, failures } = queue;
  return (
    <PanelGrid>
      <Card>
        <Stack gap={3}>
          <Stack gap={1}>
            <Title level={2}>{t.title}</Title>
            <Text variant="small">{t.hint}</Text>
          </Stack>
          <Stack gap={2}>
            {showStatus && <Text live>{queue.statusLine}</Text>}
            {queue.max > 0 && (
              <ProgressBar
                label={t.title}
                value={queue.value}
                max={queue.max}
                valueText={queue.progressText}
              />
            )}
            {failures && (
              <>
                <Banner tone="warning">
                  <Stack gap={1}>
                    <Text variant="strong">{failures.summary}</Text>
                    {failures.retry && <Text>{failures.retry}</Text>}
                    {failures.autoRetry && <Text>{t.autoRetry}</Text>}
                  </Stack>
                </Banner>
                {failures.items.length > 0 && (
                  <Collapsible title={t.failureDetails}>
                    <List label={t.failureDetails}>
                      {failures.items.map((item) => (
                        <ListItem
                          key={item.key}
                          title={item.label}
                          subtitle={item.reason}
                          wrapText
                        />
                      ))}
                    </List>
                  </Collapsible>
                )}
              </>
            )}
            {queue.canControl && (
              <Row>
                {queue.canRetry && (
                  <Button variant="secondary" onClick={queue.retryNow}>
                    {t.retryNow}
                  </Button>
                )}
                <Button variant="ghost" onClick={queue.toggle}>
                  {queue.toggleLabel}
                </Button>
              </Row>
            )}
          </Stack>
          {localNote && <Text variant="small">{localNote}</Text>}
        </Stack>
      </Card>
      <Stack gap={4}>
        {setup}
        <Card>
          <Stack gap={2}>
            <Title level={2}>{cloudTitle}</Title>
            <SwitchField
              label={t.cloudLabel}
              description={cloud.description}
              checked={cloud.allowed}
              disabled={cloud.disabled}
              onChange={(value) => {
                if (value) setConfirmOpen(true);
                else cloud.toggle(false);
              }}
            />
          </Stack>
        </Card>
      </Stack>
      <Sheet
        open={confirmOpen && !cloud.disabled && !cloud.allowed}
        onClose={() => setConfirmOpen(false)}
        title={t.confirmTitle}
        closeLabel={t.cancel}
      >
        <Text>{t.confirmDescription}</Text>
        <Text variant="small">{t.confirmScope}</Text>
        <Row justify="end">
          <Button variant="secondary" autoFocus onClick={() => setConfirmOpen(false)}>
            {t.cancel}
          </Button>
          <Button
            onClick={() => {
              setConfirmOpen(false);
              cloud.toggle(true);
            }}
          >
            {t.confirmAllow}
          </Button>
        </Row>
      </Sheet>
    </PanelGrid>
  );
}
