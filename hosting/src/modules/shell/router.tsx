import type { ReactNode } from 'react';
import type { RouteObject } from 'react-router';
import { RequireSession } from './features/auth';
import { authRoutes } from './features/auth/router';
import { notFoundRoutes } from './features/layout/router';
import { phasesRoutes } from './features/phases/router';

/**
 * Rotas do shell: o layout persistente envolve a tela de fases e as rotas dos
 * outros módulos (montadas pela aplicação), todas protegidas pela sessão.
 */
export interface ShellRoutesOptions {
  layout: ReactNode;
  /** Elemento de rota adicional após a sessão (ex.: exigir uma mudança selecionada). */
  guard?: ReactNode;
  routes: RouteObject[];
}

export function createShellRoutes({ layout, guard, routes }: ShellRoutesOptions): RouteObject[] {
  const protectedRoutes = [...phasesRoutes, ...routes];
  return [
    {
      path: '/',
      element: layout,
      children: [
        ...authRoutes,
        {
          element: <RequireSession />,
          children: guard ? [{ element: guard, children: protectedRoutes }] : protectedRoutes,
        },
        ...notFoundRoutes,
      ],
    },
  ];
}
