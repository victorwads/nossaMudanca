import type { ReactNode } from 'react';
import type { RouteObject } from 'react-router';
import { RequireSession } from './features/auth';
import { authRoutes } from './features/auth/router';
import { notFoundRoutes } from './features/layout/router';
import { phasesRoutes } from './features/phases/router';
import { plannerDocsRoutes } from './features/planner-docs/router';
import { createSettingsRoutes } from './features/settings/router';

/**
 * Rotas do shell: o layout persistente envolve a tela de fases e as rotas dos
 * outros módulos (montadas pela aplicação), todas protegidas pela sessão.
 */
export interface ShellRoutesOptions {
  layout: ReactNode;
  /** Elemento de rota adicional após a sessão (ex.: exigir uma mudança selecionada). */
  guard?: ReactNode;
  routes: RouteObject[];
  /** Seções extras de armazenamento em Configurações (ex.: uso na nuvem da mudança). */
  settingsContent?: ReactNode;
  /** Seção "IA" das Configurações, composta pela aplicação. */
  aiContent?: ReactNode;
}

export function createShellRoutes({
  layout,
  guard,
  routes,
  settingsContent,
  aiContent,
}: ShellRoutesOptions): RouteObject[] {
  const protectedRoutes = [
    ...phasesRoutes,
    ...createSettingsRoutes({ storageContent: settingsContent, aiContent }),
    ...routes,
  ];
  return [
    {
      path: '/',
      element: layout,
      children: [
        ...authRoutes,
        ...plannerDocsRoutes,
        {
          element: <RequireSession />,
          children: guard ? [{ element: guard, children: protectedRoutes }] : protectedRoutes,
        },
        ...notFoundRoutes,
      ],
    },
  ];
}
