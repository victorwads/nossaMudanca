import type { ReactNode } from 'react';
import { Button } from '@design/buttons';
import { Card, Collapsible, Screen, Stack } from '@design/containers';
import { Banner, Loading } from '@design/feedback';
import { SelectField } from '@design/forms';
import { Text } from '@design/typography';
import { useSettingsViewModel } from './Settings.viewmodel';

export interface SettingsPageProps {
  /** Seções de armazenamento compostas pela aplicação (ex.: uso na nuvem da mudança). */
  storageContent?: ReactNode;
  /** Seção de IA composta pela aplicação (preferências, busca no aparelho, consumo). */
  aiContent?: ReactNode;
}

export function SettingsPage({ storageContent, aiContent }: SettingsPageProps) {
  const vm = useSettingsViewModel();
  return (
    <Screen title={vm.t.title} subtitle={vm.t.subtitle}>
      <Collapsible title={vm.t.appearanceTitle} summary={vm.appearanceSummary} defaultOpen>
        <SelectField
          label={vm.t.themeLabel}
          value={vm.theme}
          options={vm.themeOptions}
          onChange={vm.changeTheme}
        />
        <SelectField
          label={vm.t.languageLabel}
          value={vm.language}
          options={vm.languageOptions}
          onChange={vm.changeLanguage}
        />
      </Collapsible>
      <Collapsible title={vm.t.storageTitle} summary={vm.t.storageSummary}>
        {storageContent}
        <Card>
          <Stack gap={3}>
            <Text variant="strong">{vm.t.deviceTitle}</Text>
            {vm.measuring && <Loading label={vm.t.measuring} />}
            {vm.measureFailed && <Banner tone="error">{vm.t.measureError}</Banner>}
            {vm.deviceLines.length > 0 && (
              <Stack gap={1}>
                {vm.deviceLines.map((line) => (
                  <Text key={line} variant="small">
                    {line}
                  </Text>
                ))}
              </Stack>
            )}
            {vm.feedback && <Banner tone="info">{vm.feedback}</Banner>}
            <Button variant="secondary" block disabled={vm.busy} onClick={vm.clearMedia}>
              {vm.t.clearMedia}
            </Button>
            <Stack gap={1}>
              <Button variant="danger" block disabled={vm.busy} onClick={vm.clearOffline}>
                {vm.t.clearOffline}
              </Button>
              <Text variant="small">{vm.t.clearOfflineHint}</Text>
            </Stack>
          </Stack>
        </Card>
      </Collapsible>
      {aiContent && (
        <Collapsible title={vm.t.aiTitle} summary={vm.t.aiSummary}>
          {aiContent}
        </Collapsible>
      )}
    </Screen>
  );
}
