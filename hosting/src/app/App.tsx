import { RouterProvider } from 'react-router';
import { MoveProvider } from '@/modules/moves';
import { SessionProvider } from '@/modules/shell';
import { TranslationProvider } from '@/shared/i18n';
import { router } from './router';

export function App() {
  return (
    <TranslationProvider>
      <SessionProvider>
        <MoveProvider>
          <RouterProvider router={router} />
        </MoveProvider>
      </SessionProvider>
    </TranslationProvider>
  );
}
