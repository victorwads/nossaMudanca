/** Guarda de paridade (pnpm check:tools-parity): o front implementa e registra todas as ferramentas. */
import { appToolNames, diffRegisteredTools, missingToolHandlers } from '@nossa-mudanca/app-tools';
import type { Firestore } from 'firebase/firestore';
import { describe, expect, it } from 'vitest';
import { registerWebMcpTools, type ModelContextLike } from './modelContext';
import { createWebAppTools } from './webAppTools';
import type { WebMediaFiles } from './webMediaFiles';

// Só a forma da porta importa aqui: nada é lido nem gravado.
const port = createWebAppTools({
  db: undefined as unknown as Firestore,
  files: undefined as unknown as WebMediaFiles,
});

describe('paridade de ferramentas no front (WebMCP)', () => {
  it('o adaptador web implementa o método de cada ferramenta declarada', () => {
    expect(missingToolHandlers(port)).toEqual([]);
  });

  it('o WebMCP registra exatamente as ferramentas declaradas', async () => {
    const registered: string[] = [];
    const modelContext: ModelContextLike = {
      registerTool: (tool) => void registered.push(tool.name),
    };
    await registerWebMcpTools(
      modelContext,
      port,
      { uid: 'parity' },
      null,
      new AbortController().signal,
    );
    expect(diffRegisteredTools(registered)).toEqual({ missing: [], unexpected: [] });
    expect(registered).toHaveLength(appToolNames.length);
  });
});
