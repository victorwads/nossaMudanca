/**
 * Guarda de paridade: toda ferramenta declarada em `appTools` precisa de implementação em cada
 * lado (functions com Admin SDK, hosting com Firestore Web). A tipagem (`satisfies AppToolsPort`)
 * pega a falta em tempo de compilação; estas funções pegam em teste o que a tipagem não vê
 * (adaptador montado com casts, métodos não registrados no transporte).
 */
import type { AppToolsPort, ToolContext } from './port.js';
import { appTools, type ToolName } from './tools.js';

export type PortMethod = keyof AppToolsPort;

/** Nomes de todas as ferramentas declaradas, na ordem do registro. */
export const appToolNames: readonly ToolName[] = appTools.map((tool) => tool.name);

/** Descobre qual método da porta cada ferramenta chama (executando `run` contra uma porta espiã). */
export function toolPortMethods(): Record<ToolName, PortMethod> {
  const ctx: ToolContext = { uid: 'parity' };
  const methods = {} as Record<ToolName, PortMethod>;
  for (const tool of appTools) {
    const called: PortMethod[] = [];
    const spy = new Proxy({} as AppToolsPort, {
      get: (_target, key) => {
        called.push(key as PortMethod);
        return () => Promise.resolve(undefined);
      },
    });
    const run = tool.run as (port: AppToolsPort, ctx: ToolContext, input: unknown) => Promise<unknown>;
    void run(spy, ctx, tool.example);
    const [method] = called;
    if (called.length !== 1 || !method) throw new Error(`Ferramenta ${tool.name} deve chamar exatamente um método da porta.`);
    methods[tool.name] = method;
  }
  return methods;
}

/** Ferramentas cujo método da porta não existe (ou não é função) na implementação dada. */
export function missingToolHandlers(port: object): ToolName[] {
  const methods = toolPortMethods();
  return appToolNames.filter((name) => typeof (port as Record<string, unknown>)[methods[name]] !== 'function');
}

/** Compara os nomes efetivamente registrados num transporte (MCP/WebMCP) com os declarados. */
export function diffRegisteredTools(registered: Iterable<string>): { missing: ToolName[]; unexpected: string[] } {
  const names = new Set(registered);
  const declared = new Set<string>(appToolNames);
  return {
    missing: appToolNames.filter((name) => !names.has(name)),
    unexpected: [...names].filter((name) => !declared.has(name)),
  };
}
