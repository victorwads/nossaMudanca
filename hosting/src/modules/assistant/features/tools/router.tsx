import type { RouteObject } from 'react-router';
import { toolPaths } from './paths';

export const toolRoutes: RouteObject[] = [
  {
    path: toolPaths.reference.slice(1),
    lazy: async () => {
      const { AssistantToolsPage } = await import('./screens/AssistantTools.page');
      return { Component: AssistantToolsPage };
    },
  },
];
