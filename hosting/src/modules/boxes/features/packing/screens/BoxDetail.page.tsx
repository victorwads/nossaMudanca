import { Outlet } from 'react-router';
import { Button } from '@design/buttons';
import { Screen } from '@design/containers';
import { Banner, Loading } from '@design/feedback';
import { TabBar } from '@design/navigation';
import { CodeTitle } from '@design/typography';
import { useTranslation } from '@/shared/i18n';
import { useBoxDetailViewModel } from './BoxDetail.viewmodel';

export function BoxDetailPage() {
  const vm = useBoxDetailViewModel();
  const { scoped: commons } = useTranslation((translation) => translation.commons);
  const back = { to: vm.backTo, label: vm.t.back };

  if (vm.status === 'loading') return <Loading label={vm.t.loading} />;
  if (!vm.session) {
    return (
      <Screen title={<CodeTitle code={vm.code} />} back={back}>
        <Banner tone="error">{vm.status === 'notFound' ? vm.t.notFound : vm.t.saveError}</Banner>
        {vm.status === 'error' && (
          <Button variant="secondary" onClick={vm.retry}>
            {commons.retry}
          </Button>
        )}
      </Screen>
    );
  }

  return (
    <Screen title={<CodeTitle code={vm.code} name={vm.name} status={vm.aiReview} />} back={back}>
      <TabBar items={vm.tabs} label={vm.t.tabsLabel} />
      {vm.saveError && <Banner tone="error">{vm.saveError}</Banner>}
      <Outlet context={vm.session} />
    </Screen>
  );
}
