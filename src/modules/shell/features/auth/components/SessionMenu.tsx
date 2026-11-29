import { Button } from '@design/buttons';
import { Badge } from '@design/feedback';
import { useTranslation } from '@/shared/i18n';
import { useSession } from '../context/sessionContext';
import { authService } from '../services/authService';

export function SessionMenu() {
  const session = useSession();
  const { scoped: t } = useTranslation((translation) => translation.shell.auth);
  if (session.status === 'local') return <Badge tone="neutral">{t.localMode}</Badge>;
  if (session.status !== 'signedIn') return null;
  return (
    <Button variant="ghost" size="small" onClick={() => void authService.signOut()}>
      {t.signOut}
    </Button>
  );
}
