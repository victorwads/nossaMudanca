import { useState } from 'react';
import { Button } from '@design/buttons';
import { Card, Collapsible, Row, Stack } from '@design/containers';
import { Form, SelectField, TextField } from '@design/forms';
import { Sheet } from '@design/overlays';
import { Text, Title } from '@design/typography';
import { Badge, Banner } from '@design/feedback';
import { useAnthropicAccount } from '../../anthropic/context/AnthropicAccountContext';
import {
  DEFAULT_ANTHROPIC_MODEL,
  anthropicModelOf,
} from '../../anthropic/services/anthropicConfig';
import { anthropicModelOptions, latestHaiku } from '../../anthropic/services/anthropicModels';
import type AiSettingsTranslation from '../i18n/base';

interface KeyFormProps {
  copy: AiSettingsTranslation['anthropic'];
  automatic: boolean;
  defaultTag: string;
}

export function AnthropicSettings(props: KeyFormProps) {
  const { uid } = useAnthropicAccount();
  return uid ? <AccountKeyForm key={uid} {...props} /> : null;
}

function AccountKeyForm({ copy, automatic, defaultTag }: KeyFormProps) {
  const account = useAnthropicAccount();
  const { config, snapshot } = account;
  const [draft, setDraft] = useState('');
  const [error, setError] = useState(false);
  const [focusToken, setFocusToken] = useState(0);
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const modelId = anthropicModelOf(config);
  const defaultModel =
    (account.modelIds && latestHaiku(account.modelIds)) ?? DEFAULT_ANTHROPIC_MODEL;
  const waiting = busy || Boolean(snapshot?.pending);
  const locked = waiting || !snapshot || account.readError;
  async function perform(action: () => Promise<boolean>, after?: () => void) {
    setBusy(true);
    setError(false);
    try {
      if (await action()) after?.();
      else setError(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  function saveKey() {
    const apiKey = draft.trim();
    if (locked || !apiKey || apiKey.length > 2048) return;
    void perform(
      () => account.save(apiKey),
      () => setDraft(''),
    );
  }
  function remove() {
    if (locked) return;
    setConfirmRemove(false);
    void perform(account.remove, () => {
      setDraft('');
      setFocusToken((value) => value + 1);
    });
  }
  const status = waiting
    ? copy.syncing
    : account.readError
      ? copy.readError
      : !snapshot
        ? copy.loading
        : config.apiKey
          ? copy.saved
          : copy.missing;
  return (
    <Card>
      <Stack gap={3}>
        <Row justify="between">
          <Title level={2}>{copy.title}</Title>
          <Text variant="small" live>
            <Badge tone={config.apiKey ? 'primary' : 'neutral'}>{status}</Badge>
          </Text>
        </Row>
        <Text variant="small">{copy.accountHint}</Text>
        {config.apiKey && (
          <Stack gap={1}>
            <SelectField
              label={copy.modelLabel}
              value={modelId}
              options={anthropicModelOptions(account.modelIds, modelId).map((id) => ({
                value: id,
                label: id === defaultModel ? `${id} · ${defaultTag}` : id,
              }))}
              disabled={locked || !snapshot.exists}
              onChange={(model) => {
                if (!locked && model && model !== modelId)
                  void perform(() => account.setModel(model));
              }}
            />
            <Text variant="small">{copy.modelHint}</Text>
          </Stack>
        )}
        <Form onSubmit={saveKey}>
          <TextField
            type="password"
            label={config.apiKey ? copy.replace : copy.key}
            value={draft}
            onChange={setDraft}
            focusToken={focusToken}
            hint={config.apiKey ? copy.savedHint : automatic ? copy.missingHint : copy.requiredHint}
          />
          <Row justify="between">
            <Button type="submit" disabled={locked || !draft.trim() || draft.trim().length > 2048}>
              {copy.save}
            </Button>
            {config.apiKey && (
              <Button variant="danger" disabled={locked} onClick={() => setConfirmRemove(true)}>
                {copy.remove}
              </Button>
            )}
          </Row>
        </Form>
        <Collapsible title={copy.riskTitle}>
          <Text variant="small">{copy.risk}</Text>
          <Text variant="small">{copy.billing}</Text>
        </Collapsible>
        {error && <Banner tone="error">{copy.storageError}</Banner>}
        {confirmRemove && (
          <Sheet
            open={true}
            onClose={() => setConfirmRemove(false)}
            title={copy.remove}
            description={copy.removeDescription}
            closeLabel={copy.cancel}
            footer={
              <Row justify="end">
                <Button variant="secondary" autoFocus onClick={() => setConfirmRemove(false)}>
                  {copy.cancel}
                </Button>
                <Button variant="danger" disabled={locked} onClick={remove}>
                  {copy.remove}
                </Button>
              </Row>
            }
          >
            {null}
          </Sheet>
        )}
      </Stack>
    </Card>
  );
}
