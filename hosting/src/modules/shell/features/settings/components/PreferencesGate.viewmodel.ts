import { useEffect, useState } from 'react';
import { Langs, useTranslation, type AppLanguage } from '@/shared/i18n';
import { preferencesStorage } from '../services/preferencesStorage';
import { themeService } from '../services/themeService';

/**
 * Aplica as preferências salvas: o idioma escolhido (antes de mostrar o app, sem piscar o
 * idioma do sistema) e o tema, acompanhando o sistema no modo automático.
 */
export function usePreferencesGateViewModel() {
  const { current, saved, setLanguage } = useTranslation();
  const [pending, setPending] = useState<AppLanguage | null>(() => {
    const language = preferencesStorage.getLanguage();
    return language === 'auto' ? null : language;
  });
  if (pending && current.locale === Langs[pending].locale) setPending(null);

  useEffect(() => {
    if (pending && saved !== pending) setLanguage(pending, true);
  }, [pending, saved, setLanguage]);

  useEffect(() => {
    document.documentElement.lang = current.locale;
  }, [current.locale]);

  useEffect(() => {
    themeService.apply(preferencesStorage.getTheme());
    return themeService.onSystemChange(() => {
      themeService.apply(preferencesStorage.getTheme());
    });
  }, []);

  return { ready: pending === null };
}
