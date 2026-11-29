/** Guarda de paridade (pnpm check:tools-parity): o backend implementa e registra todas as ferramentas. */
import type { Firestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import {
  appToolNames,
  diffRegisteredTools,
  missingToolHandlers,
  registerAppTools,
  type AppToolsPort,
} from '@nossa-mudanca/app-tools';
import { FirestoreAppTools, type PhotoFiles, type PhotoLinkIssuer } from './firestore-app-tools.js';

// Tipagem forte: falha de typecheck se faltar algum método da porta.
const port = new FirestoreAppTools({} as Firestore, {} as PhotoFiles, {} as PhotoLinkIssuer) satisfies AppToolsPort;

describe('paridade de ferramentas no backend (MCP)', () => {
  it('FirestoreAppTools implementa o método de cada ferramenta declarada', () => {
    expect(missingToolHandlers(port)).toEqual([]);
  });

  it('o servidor MCP registra exatamente as ferramentas declaradas', () => {
    const registered: string[] = [];
    registerAppTools({ registerTool: (name) => registered.push(name) }, port, { uid: 'parity' });
    expect(diffRegisteredTools(registered)).toEqual({ missing: [], unexpected: [] });
    expect(registered).toHaveLength(appToolNames.length);
  });
});
