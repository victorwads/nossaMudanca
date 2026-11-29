import { useState } from 'react';
import type { ConfirmationResult } from 'firebase/auth';
import { useNavigate } from 'react-router';
import { useTranslation } from '@/shared/i18n';
import { normalizePhone, phoneAuthService } from '../services/phoneAuthService';

export function usePhoneLoginViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.shell.auth);
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch {
      setError(t.error);
    } finally {
      setBusy(false);
    }
  }

  function sendCode() {
    void run(async () => {
      setConfirmation(await phoneAuthService.sendCode(normalizePhone(phone)));
    });
  }

  function confirm() {
    if (!confirmation) return;
    void run(async () => {
      await phoneAuthService.confirmCode(confirmation, code);
      void navigate('/', { replace: true });
    });
  }

  return {
    t,
    phone,
    setPhone,
    code,
    setCode,
    codeSent: confirmation !== null,
    busy,
    error,
    sendCode,
    confirm,
  };
}
