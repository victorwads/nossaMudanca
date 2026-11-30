import type { RouteObject } from 'react-router';
import { chatRoutes } from './features/chat/router';
import { toolRoutes } from './features/tools/router';

export const assistantRoutes: RouteObject[] = [...chatRoutes, ...toolRoutes];
