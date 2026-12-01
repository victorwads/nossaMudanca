import { useState } from 'react';
import { Button } from '@design/buttons';
import { Card, Collapsible, Row, Stack } from '@design/containers';
import { Form, SelectField, TextField } from '@design/forms';
import { Text, Title } from '@design/typography';
import { Badge, Banner } from '@design/feedback';
import { useOpenAiDevice } from '../../openai/hooks/useOpenAiDevice';
import { OPENAI_MODEL, saveOpenAiStorage } from '../../openai/services/openAiDeviceStorage';
import { useAiSettings } from '../context/aiSettingsContext';
import type AiSettingsTranslation from '../i18n/base';

export function OpenAiSettings({
  copy,
  automatic,
}: {
  copy: AiSettingsTranslation['byok'];
  automatic: boolean;
}) {
  const { uid } = useAiSettings();
  return uid ? <DeviceKeyForm key={uid} uid={uid} copy={copy} automatic={automatic} /> : null;
}

function DeviceKeyForm({
  uid,
  copy,
  automatic,
}: {
  uid: string;
  copy: AiSettingsTranslation['byok'];
  automatic: boolean;
}) {
  const config = useOpenAiDevice(uid);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState(false);
  const [focusToken, setFocusToken] = useState(0);
  function saveKey() {
    const apiKey = draft.trim();
    if (!apiKey) return;
    const ok = saveOpenAiStorage(uid, { ...config, apiKey });
    setError(!ok);
    if (ok) setDraft('');
  }
  function removeKey() {
    const ok = saveOpenAiStorage(uid, { ...config, apiKey: '' });
    setError(!ok);
    if (ok) {
      setDraft('');
      setFocusToken((value) => value + 1);
    }
  }
  return (
    <Card>
      <Stack gap={3}>
        <Row justify="between">
          <Title level={2}>{copy.title}</Title>
          <Text variant="small" live>
            <Badge tone={config.apiKey ? 'primary' : 'neutral'}>
              {config.apiKey ? copy.saved : copy.missing}
            </Badge>
          </Text>
        </Row>
        <Form onSubmit={saveKey}>
          <TextField
            type="password"
            label={config.apiKey ? copy.replace : copy.key}
            value={draft}
            onChange={setDraft}
            focusToken={focusToken}
            hint={config.apiKey ? copy.savedHint : automatic ? copy.missingHint : copy.requiredHint}
          />
          <Row>
            <Button type="submit" disabled={!draft.trim()}>
              {copy.save}
            </Button>
            {config.apiKey && (
              <Button variant="danger" onClick={removeKey}>
                {copy.remove}
              </Button>
            )}
          </Row>
        </Form>
        {config.apiKey && (
          <Stack gap={2}>
            <Text variant="small">{copy.model(OPENAI_MODEL)}</Text>
            <SelectField
              label={copy.tier}
              value={config.tier}
              options={[
                { value: 'flex', label: copy.flex },
                { value: 'default', label: copy.standard },
              ]}
              onChange={(tier) => {
                if (tier === 'flex' || tier === 'default')
                  setError(!saveOpenAiStorage(uid, { ...config, tier }));
              }}
            />
            <Text variant="small">{config.tier === 'flex' ? copy.flexHint : copy.defaultHint}</Text>
          </Stack>
        )}
        <Collapsible title={copy.riskTitle}>
          <Text variant="small">{copy.risk}</Text>
          <Text variant="small">{copy.billing}</Text>
        </Collapsible>
        {error && <Banner tone="error">{copy.storageError}</Banner>}
      </Stack>
    </Card>
  );
}
