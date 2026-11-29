import { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { useSession } from '../context/sessionContext';
import { authService } from '../services/authService';

export function useUserMenuViewModel() {
  const session = useSession();
  const { scoped: t } = useTranslation((translation) => translation.shell.auth);
  const [open, setOpen] = useState(false);
  const user = session.status === 'signedIn' ? session.user : null;
  return {
    t,
    local: session.status === 'local',
    user: user && {
      name: user.displayName ?? user.email ?? t.unnamed,
      email: user.email,
      photoURL: user.photoURL,
    },
    open,
    show: () => {
      setOpen(true);
    },
    hide: () => {
      setOpen(false);
    },
    signOut: () => {
      setOpen(false);
      void authService.signOut();
    },
  };
}
