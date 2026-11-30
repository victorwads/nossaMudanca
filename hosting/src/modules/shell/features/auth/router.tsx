import type { RouteObject } from 'react-router';
import { authPaths } from './paths';
import { PhoneLoginPage } from './screens/PhoneLogin.page';

/** Rotas públicas (fora da sessão). `/login/phone` é escondida: não há link na UI. */
export const authRoutes: RouteObject[] = [
  { path: authPaths.phone.slice(1), element: <PhoneLoginPage /> },
];
