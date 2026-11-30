import { Banner, Loading } from '@design/feedback';
import { FileButton } from '@design/forms';
import { useTranslation } from '@/shared/i18n';
import type { useMoveModelImport } from '../services/useMoveModelImport';

export function MoveModelImport({ state }: { state: ReturnType<typeof useMoveModelImport> }) {
  const { scoped: t } = useTranslation((translation) => translation.apartment.planning.catalog);
  if (!state.allowed) return <Banner tone="info">{t.signIn}</Banner>;
  const { result } = state;
  return (
    <>
      <FileButton
        multiple
        accept=".json,application/json"
        disabled={state.pending}
        onSelect={state.importFiles}
      >
        {t.importModel}
      </FileButton>
      {state.pending && <Loading label={t.importing} />}
      {result && result.created > 0 && <Banner tone="info">{t.imported(result.created)}</Banner>}
      {result && result.invalid.length > 0 && (
        <Banner tone="error">{t.invalidModel(result.invalid.join(', '))}</Banner>
      )}
      {result && result.duplicates.length > 0 && (
        <Banner tone="warning">{t.duplicateModel(result.duplicates.join(', '))}</Banner>
      )}
      {result && result.failed.length > 0 && (
        <Banner tone="error">{t.importFailed(result.failed.join(', '))}</Banner>
      )}
    </>
  );
}
