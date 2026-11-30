import type { RouteObject } from 'react-router';
import { LegacyRedirect } from './LegacyRedirect';
import { legacyRedirects } from './legacyPaths';

// Fallback para PWA instalada/offline: o service worker serve o shell sem passar pelo Hosting.
export const legacyRoutes: RouteObject[] = legacyRedirects.map(({ source }) => ({
  path: source,
  element: <LegacyRedirect />,
}));
