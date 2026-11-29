import { BadgeLink } from '@design/feedback';
import { useUploadIndicatorViewModel } from './UploadIndicator.viewmodel';

/** Indicador global no cabeçalho: envios pendentes e progresso; leva à lista em Configurações. */
export function UploadIndicator() {
  const vm = useUploadIndicatorViewModel();
  if (!vm.visible) return null;
  return (
    <>
      {vm.pendingLabel && <BadgeLink to={vm.to}>{vm.pendingLabel}</BadgeLink>}
      {vm.errorLabel && (
        <BadgeLink to={vm.to} tone="neutral">
          {vm.errorLabel}
        </BadgeLink>
      )}
    </>
  );
}
