import type { RouteObject } from 'react-router';
import { PhoneLoginPage } from './screens/PhoneLogin.page';

/** Rotas públicas (fora da sessão). `/entrar/telefone` é escondida: não há link na UI. */
export const authRoutes: RouteObject[] = [{ path: 'entrar/telefone', element: <PhoneLoginPage /> }];
