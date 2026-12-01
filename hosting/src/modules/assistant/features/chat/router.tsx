import type { RouteObject } from 'react-router';
import { chatPaths } from './paths';
import { AssistantPage } from './screens/Assistant.page';

export const chatRoutes: RouteObject[] = [
  { path: chatPaths.home.slice(1) + '/:conversationId?', element: <AssistantPage /> },
];
