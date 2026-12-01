import { useState } from 'react';
import { Button } from '@design/buttons';
import { Card, Collapsible, Row, Stack } from '@design/containers';
import { Form, SelectField, TextField } from '@design/forms';
import { Sheet } from '@design/overlays';
import { Text, Title } from '@design/typography';
import { Badge, Banner } from '@design/feedback';
import { useOpenAiAccount } from '../../openai/context/OpenAiAccountContext';
import { DEFAULT_OPENAI_MODEL, openAiModelOf } from '../../openai/services/openAiDeviceStorage';
import { latestLuna, openAiModelOptions } from '../../openai/services/openAiModels';
import { OPENAI_TRANSCRIBE_MODEL } from '../../media-queue/services/openAiMedia';
import type AiSettingsTranslation from '../i18n/base';

interface KeyFormProps {
  copy: AiSettingsTranslation['byok'];
  automatic: boolean;
  defaultTag: string;
}

export function OpenAiSettings(props: KeyFormProps) {
  const { uid } = useOpenAiAccount();
  return uid ? <AccountKeyForm key={uid} {...props} /> : null;
}

function AccountKeyForm({ copy, automatic, defaultTag }: KeyFormProps) {
  const account = useOpenAiAccount();
  const { config, snapshot } = account;
  const [draft, setDraft] = useState('');
  const [error, setError] = useState(false);
  const [focusToken, setFocusToken] = useState(0);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<'migrate' | 'remove' | null>(null);
  const modelId = openAiModelOf(config);
  const defaultModel = (account.modelIds && latestLuna(account.modelIds)) ?? DEFAULT_OPENAI_MODEL;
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
      () => account.save({ ...config, apiKey }),
      () => setDraft(''),
    );
  }
  function confirmAction() {
    if (locked || !confirm) return;
    setConfirm(null);
    void perform(confirm === 'migrate' ? account.migrate : account.remove, () => {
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
        : account.legacyActive
          ? copy.legacy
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
        {!account.legacyActive && <Text variant="small">{copy.accountHint}</Text>}
        {account.legacyActive && (
          <Banner
            tone="info"
            action={
              account.migrationAvailable ? (
                <Button variant="secondary" disabled={locked} onClick={() => setConfirm('migrate')}>
                  {copy.migrate}
                </Button>
              ) : undefined
            }
          >
            {copy.legacyHint}
          </Banner>
        )}
        {config.apiKey && !account.legacyActive && (
          <>
            <Stack gap={1}>
              <SelectField
                label={copy.modelLabel}
                value={modelId}
                options={openAiModelOptions(account.modelIds, modelId).map((id) => ({
                  value: id,
                  label: id === defaultModel ? `${id} · ${defaultTag}` : id,
                }))}
                disabled={locked || !snapshot.exists}
                onChange={(model) => {
                  if (!locked && model && model !== modelId)
                    void perform(() => account.setModel(model));
                }}
              />
              <Text variant="small">
                {copy.modelHint} {copy.modelAudioHint(OPENAI_TRANSCRIBE_MODEL)}
              </Text>
            </Stack>
            <Stack gap={1}>
              <SelectField
                label={copy.tier}
                value={config.tier}
                options={[
                  { value: 'flex', label: copy.flex },
                  { value: 'default', label: copy.standard },
                ]}
                disabled={locked || !snapshot.exists}
                onChange={(tier) => {
                  if (!locked && (tier === 'flex' || tier === 'default'))
                    void perform(() => account.setTier(tier));
                }}
              />
              <Text variant="small">
                {config.tier === 'flex' ? copy.flexHint : copy.defaultHint}
              </Text>
            </Stack>
          </>
        )}
        <Form onSubmit={saveKey}>
          <TextField
            type="password"
            label={config.apiKey && !account.legacyActive ? copy.replace : copy.key}
            value={draft}
            onChange={setDraft}
            focusToken={focusToken}
            hint={
              account.legacyActive
                ? copy.legacyFieldHint
                : config.apiKey
                  ? copy.savedHint
                  : automatic
                    ? copy.missingHint
                    : copy.requiredHint
            }
          />
          <Row justify="between">
            <Button type="submit" disabled={locked || !draft.trim() || draft.trim().length > 2048}>
              {copy.save}
            </Button>
            {config.apiKey && (
              <Button variant="danger" disabled={locked} onClick={() => setConfirm('remove')}>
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
        {confirm && (
          <Sheet
            open={true}
            onClose={() => setConfirm(null)}
            title={confirm === 'migrate' ? copy.migrate : copy.remove}
            description={
              confirm === 'migrate'
                ? copy.migrateDescription
                : account.legacyActive
                  ? copy.removeLegacyDescription
                  : copy.removeDescription
            }
            closeLabel={copy.cancel}
            footer={
              <Row justify="end">
                <Button variant="secondary" autoFocus onClick={() => setConfirm(null)}>
                  {copy.cancel}
                </Button>
                <Button
                  variant={confirm === 'remove' ? 'danger' : 'primary'}
                  disabled={locked}
                  onClick={confirmAction}
                >
                  {confirm === 'migrate' ? copy.migrate : copy.remove}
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
