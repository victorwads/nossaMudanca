import { settingsPaths } from '@/modules/shell';
import { useTranslation } from '@/shared/i18n';
import { useUploadEntries } from '../context/uploadQueueContext';
import { isPending, overallProgress } from '../models/upload';

/** Contagem e progresso geral dos envios pendentes, para o cabeçalho. */
export function useUploadIndicatorViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.boxes.uploads);
  const entries = useUploadEntries();
  const pending = entries.filter(isPending);
  const errors = entries.length - pending.length;
  return {
    visible: entries.length > 0,
    to: settingsPaths.storage,
    pendingLabel:
      pending.length > 0
        ? t.indicator(pending.length, Math.round(overallProgress(pending) * 100))
        : null,
    errorLabel: errors > 0 ? t.indicatorErrors(errors) : null,
  };
}
