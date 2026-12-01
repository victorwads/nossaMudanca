import { useRef } from 'react';
import { Button } from '@design/buttons';
import { Collapsible, Row, Stack, StatStrip } from '@design/containers';
import { Banner, Loading } from '@design/feedback';
import { Sheet } from '@design/overlays';
import { Text, Title } from '@design/typography';
import type { useBoxDetailViewModel } from '../screens/BoxDetail.viewmodel';
import type PackingTranslation from '../i18n/base';

interface BoxMediaResetPanelProps {
  code: string;
  reset: ReturnType<typeof useBoxDetailViewModel>['mediaReset'];
  copy: PackingTranslation['detail']['mediaReset'];
}

export function BoxMediaResetPanel({ code, reset, copy }: BoxMediaResetPanelProps) {
  const resultTarget = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const { counts } = reset;
  if (!reset.available && !reset.busy && !reset.message && !counts) return null;

  return (
    <Collapsible title={copy.panelTitle}>
      <Stack gap={2}>
        <Title level={3} focusRef={resultTarget}>
          {copy.sectionTitle}
        </Title>
        <Text variant="small">{copy.hint}</Text>
        {reset.busy && <Loading label={copy.working} />}
        {reset.message && <Banner tone={reset.failed ? 'error' : 'info'}>{reset.message}</Banner>}
        {reset.available && (
          <Row>
            <Button variant="danger" disabled={reset.busy} ref={trigger} onClick={reset.open}>
              {copy.label}
            </Button>
          </Row>
        )}
      </Stack>
      <Sheet
        open={counts !== null}
        onClose={reset.dismiss}
        title={copy.title(code)}
        description={copy.description}
        closeLabel={copy.close}
        focusOnClose={reset.busy ? resultTarget : trigger}
        footer={
          <Row justify="end">
            <Button variant="secondary" autoFocus onClick={reset.dismiss}>
              {copy.cancel}
            </Button>
            <Button variant="danger" onClick={reset.confirm}>
              {copy.confirm}
            </Button>
          </Row>
        }
      >
        {counts && (
          <StatStrip
            label={copy.countsLabel}
            items={[
              { label: copy.descriptions, value: copy.count(counts.description) },
              { label: copy.extracted, value: copy.count(counts.extractedText) },
              { label: copy.transcripts, value: copy.count(counts.transcript) },
            ]}
          />
        )}
        <Text variant="small">{copy.preserved}</Text>
      </Sheet>
    </Collapsible>
  );
}
