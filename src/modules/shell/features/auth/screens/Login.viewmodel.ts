import { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { authService } from '../services/authService';

export function useLoginViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.shell.auth);
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn() {
    setSigningIn(true);
    setError(null);
    try {
      await authService.signInWithGoogle();
    } catch {
      setError(t.error);
    } finally {
      setSigningIn(false);
    }
  }

  return { t, signingIn, error, signIn: () => void signIn() };
}
