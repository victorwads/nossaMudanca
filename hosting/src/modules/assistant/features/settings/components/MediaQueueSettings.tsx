import { useRef, useState, type ReactNode } from 'react';
import { Button } from '@design/buttons';
import { Card, PanelGrid, Row, Stack } from '@design/containers';
import { FailureDetails, ProgressBar } from '@design/feedback';
import { SwitchField } from '@design/forms';
import { Sheet } from '@design/overlays';
import { Text, Title } from '@design/typography';
import type { mediaQueueSettings } from './mediaQueueSettings.viewmodel';
import { CloudConsentSheet } from './CloudConsentSheet';

interface MediaQueueCopy {
  title: string;
  hint: string;
  autoRetry: string;
  failureDetails: string;
  retryNow: string;
  clearErrors: string;
  clearAndRetry: string;
  clearTitle: string;
  clearDescription: string;
  clearOnly: string;
  clearTiming: string;
  clearKeepsPaused: string;
  cleared: string;
  cloudLabel: string;
  confirmTitle: string;
  cancel: string;
  confirmDescription: string;
  confirmScope: string;
  confirmAllow: string;
}
type Queue = ReturnType<typeof mediaQueueSettings> & {
  route: string | null;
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
  cloudTitle,
  localNote,
  showStatus,
  setup,
}: {
  queue: Queue;
  t: MediaQueueCopy;
  cloudTitle: string;
  localNote: string | undefined;
  showStatus: boolean;
  setup: ReactNode;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { cloud, failures } = queue;
  const [clearFor, setClearFor] = useState<string | null>(null);
  const [clearedFor, setClearedFor] = useState<string | null>(null);
  const queueTitle = useRef<HTMLHeadingElement>(null);
  function clearErrors(retryImmediately: boolean) {
    setClearFor(null);
    setClearedFor(queue.scopeKey);
    queue.clearErrors(retryImmediately);
  }
  return (
    <PanelGrid>
      <Card>
        <Stack gap={3}>
          <Stack gap={1}>
            <Title level={2} focusRef={queueTitle}>
              {t.title}
            </Title>
            <Text variant="small">{t.hint}</Text>
          </Stack>
          <Stack gap={2}>
            {showStatus && <Text live>{queue.statusLine}</Text>}
            {queue.route && <Text variant="small">{queue.route}</Text>}
            {clearedFor === queue.scopeKey && !failures && (
              <Text variant="small" live>
                {t.cleared}
              </Text>
            )}
            {queue.max > 0 && (
              <ProgressBar
                label={t.title}
                value={queue.value}
                max={queue.max}
                valueText={queue.progressText}
              />
            )}
            {failures && (
              <FailureDetails
                summary={failures.summary}
                hints={[
                  ...(failures.retry ? [failures.retry] : []),
                  ...(failures.autoRetry ? [t.autoRetry] : []),
                ]}
                detailsTitle={t.failureDetails}
                items={failures.items.map((item) => ({
                  id: item.key,
                  title: item.label,
                  reason: item.reason,
                }))}
                onRetry={() => clearErrors(true)}
                retryDisabled={!queue.canClearAndRetry}
                retryLabel={t.clearAndRetry}
                onClear={() => {
                  setClearedFor(null);
                  setClearFor(queue.scopeKey);
                }}
                clearLabel={t.clearErrors}
              />
            )}
            {queue.canControl && (
              <Row>
                <Button
                  variant={queue.canClearAndRetry ? 'ghost' : 'secondary'}
                  onClick={queue.toggle}
                >
                  {queue.toggleLabel}
                </Button>
              </Row>
            )}
          </Stack>
          {localNote && <Text variant="small">{localNote}</Text>}
        </Stack>
      </Card>
      <Stack gap={3}>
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
      <CloudConsentSheet
        open={confirmOpen && !cloud.disabled && !cloud.allowed}
        onClose={() => setConfirmOpen(false)}
        title={t.confirmTitle}
        description={t.confirmDescription}
        scope={t.confirmScope}
        cancelLabel={t.cancel}
        allowLabel={t.confirmAllow}
        onAllow={() => {
          setConfirmOpen(false);
          cloud.toggle(true);
        }}
      />
      <Sheet
        open={clearFor === queue.scopeKey && Boolean(failures)}
        onClose={() => setClearFor(null)}
        title={t.clearTitle}
        closeLabel={t.cancel}
        description={t.clearDescription}
        focusOnClose={clearedFor === queue.scopeKey ? queueTitle : undefined}
        footer={
          <Row justify="end">
            <Button variant="ghost" autoFocus onClick={() => setClearFor(null)}>
              {t.cancel}
            </Button>
            <Button
              variant={queue.canClearAndRetry ? 'secondary' : 'primary'}
              onClick={() => clearErrors(false)}
            >
              {queue.canClearAndRetry ? t.clearOnly : t.clearErrors}
            </Button>
            {queue.canClearAndRetry && (
              <Button onClick={() => clearErrors(true)}>{t.clearAndRetry}</Button>
            )}
          </Row>
        }
      >
        {queue.canClearAndRetry && <Text variant="small">{t.clearTiming}</Text>}
        {!queue.canClearAndRetry && queue.canControl && (
          <Text variant="small">{t.clearKeepsPaused}</Text>
        )}
      </Sheet>
    </PanelGrid>
  );
}
