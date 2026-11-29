import { RouterProvider } from 'react-router';
import { WebMcpBridge } from '@/modules/assistant';
import { MoveProvider } from '@/modules/moves';
import { PreferencesGate, SessionProvider } from '@/modules/shell';
import { TranslationProvider } from '@/shared/i18n';
import { router } from './router';

export function App() {
  return (
    <TranslationProvider>
      <PreferencesGate>
        <SessionProvider>
          <MoveProvider>
            <WebMcpBridge />
            <RouterProvider router={router} />
          </MoveProvider>
        </SessionProvider>
      </PreferencesGate>
    </TranslationProvider>
  );
}
