import { Outlet } from 'react-router';
import { Button } from '@design/buttons';
import { Row, Screen, Stack } from '@design/containers';
import { Banner, BadgeLink, Loading } from '@design/feedback';
import { TabBar } from '@design/navigation';
import { CodeTitle, Icon, Text } from '@design/typography';
import { Sheet } from '@design/overlays';
import { useTranslation } from '@/shared/i18n';
import { useBoxDetailViewModel } from './BoxDetail.viewmodel';
import { ParentBadge } from './ParentBadge';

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
      {vm.mediaReset.available && (
        <Row justify="end">
          <Button
            variant="secondary"
            size="small"
            disabled={vm.mediaReset.busy}
            onClick={vm.mediaReset.open}
          >
            <Icon name="x" /> {vm.t.mediaReset.label}
          </Button>
        </Row>
      )}
      {vm.mediaReset.busy && <Loading label={vm.t.mediaReset.working} />}
      {vm.mediaReset.message && (
        <Banner tone={vm.mediaReset.failed ? 'error' : 'info'}>{vm.mediaReset.message}</Banner>
      )}
      <Sheet
        open={vm.mediaReset.counts !== null}
        onClose={vm.mediaReset.dismiss}
        title={vm.t.mediaReset.title}
        description={vm.t.mediaReset.description}
        closeLabel={vm.t.mediaReset.cancel}
        footer={
          <Row justify="end">
            <Button variant="secondary" autoFocus onClick={vm.mediaReset.dismiss}>
              {vm.t.mediaReset.cancel}
            </Button>
            <Button variant="danger" onClick={vm.mediaReset.confirm}>
              {vm.t.mediaReset.label}
            </Button>
          </Row>
        }
      >
        {vm.mediaReset.counts && (
          <Stack gap={1}>
            <Text>{vm.t.mediaReset.descriptions(vm.mediaReset.counts.description)}</Text>
            <Text>{vm.t.mediaReset.extracted(vm.mediaReset.counts.extractedText)}</Text>
            <Text>{vm.t.mediaReset.transcripts(vm.mediaReset.counts.transcript)}</Text>
          </Stack>
        )}
      </Sheet>
      {vm.saveError && <Banner tone="error">{vm.saveError}</Banner>}
      <Outlet key={`${vm.code}:${vm.mediaReset.outletRevision}`} context={vm.session} />
    </Screen>
  );
}
