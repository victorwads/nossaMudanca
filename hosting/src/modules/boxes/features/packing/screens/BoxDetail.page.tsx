import { Outlet } from 'react-router';
import { Button } from '@design/buttons';
import { Row, Screen } from '@design/containers';
import { Banner, BadgeLink, Loading } from '@design/feedback';
import { TabBar } from '@design/navigation';
import { CodeTitle, Text } from '@design/typography';
import { useTranslation } from '@/shared/i18n';
import { useBoxDetailViewModel } from './BoxDetail.viewmodel';
import { ParentBadge } from './ParentBadge';
import { BoxMediaResetPanel } from '../components/BoxMediaResetPanel';

export function BoxDetailPage() {
  const vm = useBoxDetailViewModel();
  const { scoped: commons } = useTranslation((translation) => translation.commons);
  const back = { to: vm.backTo, label: vm.t.back };

  if (vm.status === 'loading') return <Loading label={vm.t.loading} />;
  if (!vm.session) {
    return (
      <Screen embedded={vm.embedded} title={<CodeTitle code={vm.code} />} back={back}>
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
    <Screen
      embedded={vm.embedded}
      title={<CodeTitle code={vm.code} name={vm.name} marks={vm.marks} />}
      subtitle={vm.parent && <ParentBadge parent={vm.parent} />}
      back={back}
    >
      {vm.children.length > 0 && (
        <Row gap={2}>
          <Text variant="small">{vm.nestingT.childrenTitle}</Text>
          {vm.children.map((child) => (
            <BadgeLink key={child.code} to={child.to} tone="neutral">
              {child.label}
            </BadgeLink>
          ))}
        </Row>
      )}
      <TabBar items={vm.tabs} label={vm.t.tabsLabel} />
      {vm.saveError && <Banner tone="error">{vm.saveError}</Banner>}
      <Outlet key={`${vm.code}:${vm.mediaReset.outletRevision}`} context={vm.session} />
      <BoxMediaResetPanel
        key={vm.code}
        code={vm.code}
        reset={vm.mediaReset}
        copy={vm.t.mediaReset}
      />
    </Screen>
  );
}
