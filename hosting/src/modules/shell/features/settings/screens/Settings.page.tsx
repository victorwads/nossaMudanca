import { Outlet } from 'react-router';
import { ButtonLink } from '@design/buttons';
import { useTranslation } from '@/shared/i18n';
import { PLANNER_DOCS_PATH } from '../../planner-docs/paths';
import { Row, Screen, SplitLayout } from '@design/containers';
import { TabBar } from '@design/navigation';
import { useSettingsViewModel } from './Settings.viewmodel';

export function SettingsPage() {
  const vm = useSettingsViewModel();
  const { scoped: docs } = useTranslation((translation) => translation.shell.plannerDocs);
  return (
    <Screen title={vm.t.title}>
      <SplitLayout
        variant="settings"
        leading={<TabBar items={vm.tabs} label={vm.t.title} orientation="vertical-desktop" />}
      >
        <Outlet />
      </SplitLayout>
      <Row>
        <ButtonLink variant="subtle" to={PLANNER_DOCS_PATH}>
          {docs.link}
        </ButtonLink>
      </Row>
    </Screen>
  );
}
