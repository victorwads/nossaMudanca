import { useLocation } from 'react-router';
import { ReplacePath } from '@/shared/navigation/ReplacePath';
import { matchLegacyPath } from './legacyPaths';

export function LegacyRedirect() {
  const { pathname } = useLocation();
  const target = matchLegacyPath(pathname);
  return target ? <ReplacePath to={target.pathname} /> : null;
}
