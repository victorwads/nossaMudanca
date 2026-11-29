import type { RouteObject } from 'react-router';
import { NotFoundPage } from './screens/NotFound.page';

export const notFoundRoutes: RouteObject[] = [{ path: '*', element: <NotFoundPage /> }];
