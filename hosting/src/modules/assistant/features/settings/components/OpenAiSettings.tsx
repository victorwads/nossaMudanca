import { useState } from 'react';
import { Button } from '@design/buttons';
import { Card, PanelGrid, Row, Stack } from '@design/containers';
import { Form, SelectField, TextField } from '@design/forms';
import { Text, Title } from '@design/typography';
import { Badge, Banner } from '@design/feedback';
import { useOpenAiDevice } from '../../openai/hooks/useOpenAiDevice';
import { OPENAI_MODEL, saveOpenAiStorage } from '../../openai/services/openAiDeviceStorage';
import { useAiSettings } from '../context/aiSettingsContext';
import type AiSettingsTranslation from '../i18n/base';

export function OpenAiSettings({ copy }: { copy: AiSettingsTranslation['byok'] }) {
  const { uid } = useAiSettings();
  return uid ? <DeviceKeyForm key={uid} uid={uid} copy={copy} /> : null;
}

function DeviceKeyForm({ uid, copy }: { uid: string; copy: AiSettingsTranslation['byok'] }) {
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
        <Text variant="small">{copy.model(OPENAI_MODEL)}</Text>
        <PanelGrid>
          <Stack gap={2}>
            <Banner tone="warning">
              <Stack gap={1}>
                <Text variant="strong">{copy.riskTitle}</Text>
                <Text>{copy.risk}</Text>
              </Stack>
            </Banner>
            <Text variant="small">{copy.billing}</Text>
          </Stack>
          <Stack gap={3}>
            <Form onSubmit={saveKey}>
              <TextField
                type="password"
                label={config.apiKey ? copy.replace : copy.key}
                value={draft}
                onChange={setDraft}
                focusToken={focusToken}
                hint={config.apiKey ? copy.savedHint : copy.missingHint}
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
        </PanelGrid>
        {error && <Banner tone="error">{copy.storageError}</Banner>}
      </Stack>
    </Card>
  );
}
