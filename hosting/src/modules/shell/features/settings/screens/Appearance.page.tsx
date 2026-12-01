import { Button } from '@design/buttons';
import { Card, Row, Stack } from '@design/containers';
import { SelectField } from '@design/forms';
import { Text, Title } from '@design/typography';
import { useAppUpdatesViewModel } from './AppUpdates.viewmodel';
import { useAppearanceViewModel } from './Appearance.viewmodel';

export function AppearancePage() {
  const vm = useAppearanceViewModel();
  const updates = useAppUpdatesViewModel();
  return (
    <Stack gap={4}>
      <Card>
        <Stack gap={4}>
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
        </Stack>
      </Card>
      <Card>
        <Stack gap={3}>
          <Stack gap={1}>
            <Title level={2}>{vm.t.updateTitle}</Title>
            <Text variant="small">{updates.versionLabel}</Text>
          </Stack>
          <Text live>{updates.message}</Text>
          {!updates.unavailable && (
            <Row>
              <Button
                variant={updates.canUpdate ? 'primary' : 'secondary'}
                pending={updates.busy}
                onClick={updates.canUpdate ? updates.updateNow : updates.checkForUpdates}
              >
                {updates.canUpdate ? vm.t.updateNow : vm.t.checkForUpdates}
              </Button>
            </Row>
          )}
        </Stack>
      </Card>
    </Stack>
  );
}
