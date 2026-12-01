import type { ReactNode } from 'react';
import { Outlet } from 'react-router';
import { AppFrame } from '@design/containers';
import { AppNavigation, TopBar, type NavItem } from '@design/navigation';
import type { ModuleNavigation } from '@/shared/navigation/contribution';
import { useTranslation } from '@/shared/i18n';
import { UserMenu } from '../../auth';
import { InstallBanner, UpdateBanner } from '../../install';
import { NavigationContext } from '../context/navigationContext';

/** Shell persistente: cabeçalho, conteúdo das rotas filhas e navegação dos módulos. */
export interface AppLayoutProps {
  navigation: readonly ModuleNavigation[];
  /** Conteúdo extra no cabeçalho, composto pela aplicação (ex.: troca de mudança). */
  headerAccessory?: ReactNode;
  headerActivity?: ReactNode;
  /** Conteúdo extra na folha da conta (ex.: QR de convite). */
  accountContent?: ReactNode;
}

export function AppLayout({
  navigation,
  headerAccessory,
  headerActivity,
  accountContent,
}: AppLayoutProps) {
  const { scoped: t } = useTranslation((translation) => translation.shell.layout);
  const items: NavItem[] = [
    { id: 'home', to: '/', label: t.home, icon: '🏠', end: true },
    ...navigation.flatMap((contribution) => (contribution.item ? [contribution.item] : [])),
  ];
  return (
    <NavigationContext.Provider value={navigation}>
      <AppFrame
        header={
          <TopBar
            brand={t.appName}
            homeTo="/"
            trailing={headerAccessory}
            activity={headerActivity}
            account={<UserMenu>{accountContent}</UserMenu>}
          />
        }
        navigation={<AppNavigation items={items} label={t.navigationLabel} />}
      >
        <UpdateBanner />
        <InstallBanner />
        <Outlet />
      </AppFrame>
    </NavigationContext.Provider>
  );
}
