import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from '@/shared/i18n';
import { useSession } from '../context/sessionContext';
import { SETTINGS_PATH } from '../../settings';
import { authService } from '../services/authService';

export function useUserMenuViewModel() {
  const session = useSession();
  const { scoped: t } = useTranslation((translation) => translation.shell.auth);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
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
    confirming,
    show: () => {
      setConfirming(false);
      setOpen(true);
    },
    hide: () => {
      setOpen(false);
    },
    /** First tap asks; signing out is easy to hit by accident. */
    askSignOut: () => {
      setConfirming(true);
    },
    cancelSignOut: () => {
      setConfirming(false);
    },
    openSettings: () => {
      setOpen(false);
      void navigate(SETTINGS_PATH);
    },
    signOut: () => {
      setConfirming(false);
      setOpen(false);
      void authService.signOut();
    },
  };
}
