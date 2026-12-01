import { useState } from 'react';
import { Button } from '@design/buttons';
import { Row, Stack } from '@design/containers';
import { Banner } from '@design/feedback';
import { Code, Text } from '@design/typography';
import { useTranslation } from '@/shared/i18n';

const TOOLS_FLAG = 'chrome://flags/#prompt-api-tool-use';

export function NanoToolsSetup() {
  const { scoped: t } = useTranslation((translation) => translation.assistant.nano);
  const [feedback, setFeedback] = useState<string | null>(null);
  const copy = () => {
    void (async () => {
      try {
        await navigator.clipboard.writeText(TOOLS_FLAG);
        setFeedback(t.copied);
      } catch {
        setFeedback(t.copyFailed);
      }
    })();
  };
  return (
    <Stack gap={1}>
      <Banner tone="warning">
        <Stack gap={2}>
          <Text variant="strong">{t.toolsTitle}</Text>
          <Text>{t.toolsSteps}</Text>
          <Code wrap>{TOOLS_FLAG}</Code>
        </Stack>
      </Banner>
      <Row>
        <Button variant="secondary" onClick={copy}>
          {t.copyTools}
        </Button>
      </Row>
      <Text variant="small" live>
        {feedback}
      </Text>
    </Stack>
  );
}
