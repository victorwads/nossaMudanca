import type { ToolContext } from '@nossa-mudanca/app-tools';
import { useEffect } from 'react';
import { LOCAL_MOVE_ID, useMoves } from '@/modules/moves';
import { useSession } from '@/modules/shell';
import { getFirebase } from '@/shared/config/firebase';
import { useTranslation } from '@/shared/i18n';
import { findModelContext } from '../services/modelContextApi';

/**
 * Expõe as ferramentas do app via WebMCP quando o navegador tem a API, agindo como o usuário
 * logado e com a mudança aberta como padrão. Sem WebMCP, sem login ou em modo local: nada.
 * Logout ou troca de mudança desregistram (AbortSignal) e registram de novo. O adaptador (zod,
 * Firestore, app-tools) só é baixado quando o navegador tem WebMCP.
 */
export function useWebMcpBridgeViewModel(): void {
  const session = useSession();
  const { current } = useMoves();
  const { scoped: t } = useTranslation((translation) => translation.assistant.webmcp);
  const user = session.status === 'signedIn' ? session.user : null;
  const uid = user?.uid ?? null;
  const name = user?.displayName ?? null;
  const photoURL = user?.photoURL ?? null;
  const move = current && current.id !== LOCAL_MOVE_ID ? current : null;
  const moveId = move?.id ?? null;
  const hint = move ? t.currentMoveHint(move.name, move.id) : null;

  useEffect(() => {
    if (!uid) return;
    const modelContext = findModelContext();
    const firebase = getFirebase();
    if (!modelContext || !firebase) return;
    const controller = new AbortController();
    const ctx: ToolContext = {
      uid,
      ...(name ? { name } : {}),
      ...(photoURL ? { photoURL } : {}),
    };
    const currentMove = moveId && hint ? { id: moveId, hint } : null;
    void import('../services/startWebMcp')
      .then(({ startWebMcp }) => {
        if (controller.signal.aborted) return;
        return startWebMcp({
          modelContext,
          firebase,
          ctx,
          move: currentMove,
          signal: controller.signal,
          onError: reportError,
        });
      })
      .catch((error: unknown) => {
        reportError('*', error);
      });
    return () => {
      controller.abort();
    };
  }, [uid, name, photoURL, moveId, hint]);
}

function reportError(tool: string, error: unknown): void {
  console.error('webmcp', tool, error);
}
