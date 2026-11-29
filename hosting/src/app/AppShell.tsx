import { AppLayout } from '@/modules/shell';
import { useAppNavigation } from './navigation';

export function AppShell() {
  return <AppLayout navigation={useAppNavigation()} />;
}
