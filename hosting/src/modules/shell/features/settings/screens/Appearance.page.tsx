import { Card } from '@design/containers';
import { SelectField } from '@design/forms';
import { useAppearanceViewModel } from './Appearance.viewmodel';

export function AppearancePage() {
  const vm = useAppearanceViewModel();
  return (
    <Card>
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
    </Card>
  );
}
