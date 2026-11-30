import type { RouteObject } from 'react-router';
import { chatPaths } from './paths';
import { AssistantSoonPage } from './screens/AssistantSoon.page';

export const chatRoutes: RouteObject[] = [
  { path: chatPaths.home.slice(1), element: <AssistantSoonPage /> },
];
