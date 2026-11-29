import type { ReactNode } from 'react';
import type { RouteObject } from 'react-router';
import { RequireSession } from './features/auth';
import { notFoundRoutes } from './features/layout/router';
import { phasesRoutes } from './features/phases/router';

/**
 * Rotas do shell: o layout persistente envolve a tela de fases e as rotas dos
 * outros módulos (montadas pela aplicação), todas protegidas pela sessão.
 */
export function createShellRoutes(layout: ReactNode, moduleRoutes: RouteObject[]): RouteObject[] {
  return [
    {
      path: '/',
      element: layout,
      children: [
        { element: <RequireSession />, children: [...phasesRoutes, ...moduleRoutes] },
        ...notFoundRoutes,
      ],
    },
  ];
}
