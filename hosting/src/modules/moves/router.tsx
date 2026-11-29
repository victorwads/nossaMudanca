import type { RouteObject } from 'react-router';
import { membershipRoutes } from './features/membership/router';

export const movesRoutes: RouteObject[] = [...membershipRoutes];
