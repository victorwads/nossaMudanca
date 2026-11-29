import { RouterProvider } from 'react-router';
import { WebMcpBridge } from '@/modules/assistant';
import { UploadQueueProvider } from '@/modules/boxes';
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
            {/* Fila global de envios: fora das telas, sobrevive à troca de aba e ao reload. */}
            <UploadQueueProvider>
              <WebMcpBridge />
              <RouterProvider router={router} />
            </UploadQueueProvider>
          </MoveProvider>
        </SessionProvider>
      </PreferencesGate>
    </TranslationProvider>
  );
}
