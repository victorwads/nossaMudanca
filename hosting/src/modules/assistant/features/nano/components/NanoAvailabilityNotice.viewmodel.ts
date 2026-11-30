import { useState } from 'react';
import { useTranslation } from '@/shared/i18n';

const CHROME_AI_SETTINGS = 'chrome://settings/ai';

export function useNanoAvailabilityNoticeViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.assistant.nano);
  const [result, setResult] = useState<'success' | 'error' | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(CHROME_AI_SETTINGS);
      setResult('success');
    } catch {
      setResult('error');
    }
  }

  return {
    desktopHint: t.desktopHint,
    enableHint: t.enableHint(CHROME_AI_SETTINGS),
    pasteHint: t.pasteHint,
    copyLabel: t.copy,
    copyError: result === 'error',
    copied: result === 'success',
    copiedMessage: t.copied,
    copyErrorMessage: t.copyFailed,
    copy: () => {
      void copy();
    },
  };
}
