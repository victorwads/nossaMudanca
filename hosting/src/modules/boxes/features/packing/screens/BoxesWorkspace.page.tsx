import { Outlet } from 'react-router';
import { SplitLayout } from '@design/containers';
import { EmptyState } from '@design/feedback';
import { BoxListPage } from './BoxList.page';
import { useBoxesWorkspaceViewModel } from './BoxesWorkspace.viewmodel';

export function BoxesWorkspacePage() {
  const vm = useBoxesWorkspaceViewModel();
  return (
    <SplitLayout
      variant="master-detail"
      showDetail={Boolean(vm.code)}
      leading={vm.showList && <BoxListPage selectedCode={vm.code} revision={vm.revision} />}
    >
      {vm.code ? (
        <Outlet context={{ refreshList: vm.refresh, desktop: vm.desktop }} />
      ) : (
        <EmptyState icon="📦" title={vm.t.selectBox} description={vm.t.selectBoxHint} />
      )}
    </SplitLayout>
  );
}
