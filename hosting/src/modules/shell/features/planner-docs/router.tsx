import type { RouteObject } from 'react-router';
import { PLANNER_DOCS_PATH } from './paths';
import { PlannerDocsPage } from './screens/PlannerDocs.page';

export const plannerDocsRoutes: RouteObject[] = [
  { path: PLANNER_DOCS_PATH, element: <PlannerDocsPage /> },
];
