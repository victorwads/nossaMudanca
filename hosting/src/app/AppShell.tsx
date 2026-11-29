import { UploadIndicator } from '@/modules/boxes';
import { MoveSwitcher, MyInviteCard } from '@/modules/moves';
import { AppLayout } from '@/modules/shell';
import { useAppNavigation } from './navigation';

export function AppShell() {
  return (
    <AppLayout
      navigation={useAppNavigation()}
      headerAccessory={
        <>
          <UploadIndicator />
          <MoveSwitcher />
        </>
      }
      accountContent={<MyInviteCard />}
    />
  );
}
