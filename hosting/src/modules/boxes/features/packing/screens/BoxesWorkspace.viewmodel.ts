import { useCallback, useReducer, useSyncExternalStore } from 'react';
import { useParams } from 'react-router';
import { useTranslation } from '@/shared/i18n';

// Mesmo breakpoint que o layout master-detail do DS.
const desktopQuery = '(min-width: 1024px)';

function subscribe(onChange: () => void) {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

function isDesktop() {
  return window.matchMedia(desktopQuery).matches;
}

export function useBoxesWorkspaceViewModel() {
  const { code } = useParams();
  const desktop = useSyncExternalStore(subscribe, isDesktop);
  const [revision, refreshList] = useReducer((value: number) => value + 1, 0);
  const { scoped: t } = useTranslation((translation) => translation.boxes.packing.list);
  const refresh = useCallback(() => refreshList(), [refreshList]);
  return { t, code, desktop, showList: desktop || !code, revision, refresh };
}
