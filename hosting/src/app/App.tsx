import { RouterProvider } from 'react-router';
import {
  AiBackgroundQueuesProvider,
  AiSettingsProvider,
  AssistantRunsProvider,
  WebMcpBridge,
} from '@/modules/assistant';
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
              {/* IA: preferências da conta e fila de embeddings da mudança atual. */}
              <AiSettingsProvider>
                {/* Conversas rodam fora das telas; a revisão automática também usa esse runner. */}
                <AssistantRunsProvider>
                  <AiBackgroundQueuesProvider>
                    <WebMcpBridge />
                    <RouterProvider router={router} />
                  </AiBackgroundQueuesProvider>
                </AssistantRunsProvider>
              </AiSettingsProvider>
            </UploadQueueProvider>
          </MoveProvider>
        </SessionProvider>
      </PreferencesGate>
    </TranslationProvider>
  );
}
