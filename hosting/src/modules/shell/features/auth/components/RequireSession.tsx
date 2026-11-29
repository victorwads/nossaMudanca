import { Outlet } from 'react-router';
import { Loading } from '@design/feedback';
import { useTranslation } from '@/shared/i18n';
import { useSession } from '../context/sessionContext';
import { LoginPage } from '../screens/Login.page';

/** Elemento de rota: libera as rotas filhas somente com sessão (ou em modo local). */
export function RequireSession() {
  const session = useSession();
  const { scoped: t } = useTranslation((translation) => translation.shell.auth);
  if (session.status === 'loading') return <Loading label={t.checking} />;
  if (session.status === 'signedOut') return <LoginPage />;
  return <Outlet />;
}
