import { Outlet } from 'react-router';
import { Screen } from '@design/containers';
import { TabBar } from '@design/navigation';
import { useSettingsViewModel } from './Settings.viewmodel';

export function SettingsPage() {
  const vm = useSettingsViewModel();
  return (
    <Screen title={vm.t.title} subtitle={vm.t.subtitle}>
      <TabBar items={vm.tabs} label={vm.t.title} />
      <Outlet />
    </Screen>
  );
}
