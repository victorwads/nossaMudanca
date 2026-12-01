import { useState } from 'react';
import { Button } from '@design/buttons';
import { Card, Row, Stack } from '@design/containers';
import { SelectField, TextField } from '@design/forms';
import { Text, Title } from '@design/typography';
import { Banner } from '@design/feedback';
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
  return (
    <Card>
      <Stack gap={3}>
        <Title level={2}>{copy.title}</Title>
        <Text variant="small">{copy.model(OPENAI_MODEL)}</Text>
        <Banner tone="warning">{copy.risk}</Banner>
        <Text variant="small" live>
          {config.apiKey ? copy.saved : copy.missing}
        </Text>
        <TextField type="password" label={copy.key} value={draft} onChange={setDraft} />
        {error && <Banner tone="error">{copy.storageError}</Banner>}
        <Row wrap>
          <Button
            disabled={!draft.trim()}
            onClick={() => {
              const ok = saveOpenAiStorage(uid, { ...config, apiKey: draft.trim() });
              setError(!ok);
              if (ok) setDraft('');
            }}
          >
            {copy.save}
          </Button>
          {config.apiKey && (
            <Button
              variant="secondary"
              onClick={() => {
                setDraft('');
                setError(!saveOpenAiStorage(uid, { ...config, apiKey: '' }));
              }}
            >
              {copy.remove}
            </Button>
          )}
        </Row>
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
    </Card>
  );
}
