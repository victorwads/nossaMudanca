import { RouterProvider } from 'react-router';
import { SessionProvider } from '@/modules/shell';
import { TranslationProvider } from '@/shared/i18n';
import { router } from './router';

export function App() {
  return (
    <TranslationProvider>
      <SessionProvider>
        <RouterProvider router={router} />
      </SessionProvider>
    </TranslationProvider>
  );
}
