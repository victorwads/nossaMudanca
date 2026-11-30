import { Outlet } from 'react-router';
import { ButtonLink } from '@design/buttons';
import { useTranslation } from '@/shared/i18n';
import { PLANNER_DOCS_PATH } from '../../planner-docs/paths';
import { Screen } from '@design/containers';
import { TabBar } from '@design/navigation';
import { useSettingsViewModel } from './Settings.viewmodel';

export function SettingsPage() {
  const vm = useSettingsViewModel();
  const { scoped: docs } = useTranslation((translation) => translation.shell.plannerDocs);
  return (
    <Screen
      title={vm.t.title}
      subtitle={vm.t.subtitle}
      actions={
        <ButtonLink variant="secondary" size="small" to={PLANNER_DOCS_PATH}>
          {docs.link}
        </ButtonLink>
      }
    >
      <TabBar items={vm.tabs} label={vm.t.title} />
      <Outlet />
    </Screen>
  );
}
