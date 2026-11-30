import type { RouteObject } from 'react-router';
import { chatRoutes } from './features/chat/router';

export const assistantRoutes: RouteObject[] = [...chatRoutes];
