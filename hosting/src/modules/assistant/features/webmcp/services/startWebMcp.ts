import type { ToolContext } from '@nossa-mudanca/app-tools';
import type { FirebaseServices } from '@/shared/config/firebase';
import { registerWebMcpTools } from './modelContext';
import type { CurrentMoveContext, ModelContextLike } from './modelContextApi';
import { createWebAppTools } from './webAppTools';
import { createStorageMediaFiles } from './webMediaFiles';

export interface WebMcpSession {
  modelContext: ModelContextLike;
  firebase: Pick<FirebaseServices, 'db' | 'storage'>;
  ctx: ToolContext;
  move: CurrentMoveContext | null;
  signal: AbortSignal;
  onError: (tool: string, error: unknown) => void;
}

/** Monta a porta web (Firestore + Storage do app) e registra as ferramentas no WebMCP. */
export function startWebMcp(session: WebMcpSession): Promise<string[]> {
  const port = createWebAppTools({
    db: session.firebase.db,
    files: createStorageMediaFiles(session.firebase.storage, session.firebase.db),
  });
  return registerWebMcpTools(
    session.modelContext,
    port,
    session.ctx,
    session.move,
    session.signal,
    session.onError,
  );
}
