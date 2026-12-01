import type { AppToolsPort } from '@nossa-mudanca/app-tools';
import { describe, expect, it, vi } from 'vitest';
import {
  findModelContext,
  registerWebMcpTools,
  type ModelContextLike,
  type ModelContextTool,
} from './modelContext';

/** Porta falsa: só listBoxes responde; o resto falha se for chamado. */
const port = new Proxy({} as AppToolsPort, {
  get: (_target, key) =>
    key === 'listBoxes'
      ? (_ctx: unknown, input: { moveId: string }) =>
          Promise.resolve({ boxes: [], moveId: input.moveId })
      : () => Promise.reject(new Error('inesperado')),
});

function fakeContext() {
  const tools = new Map<string, ModelContextTool>();
  const modelContext: ModelContextLike & { tools: typeof tools } = {
    tools,
    registerTool: (tool, options) => {
      tools.set(tool.name, tool);
      options?.signal?.addEventListener('abort', () => tools.delete(tool.name));
      return Promise.resolve();
    },
  };
  return modelContext;
}

describe('findModelContext', () => {
  it('prefere document.modelContext e aceita navigator.modelContext (Chrome antigo)', () => {
    const current = { registerTool: vi.fn() };
    const legacy = { registerTool: vi.fn() };
    expect(
      findModelContext({
        document: { modelContext: current },
        navigator: { modelContext: legacy },
      }),
    ).toBe(current);
    expect(findModelContext({ document: {}, navigator: { modelContext: legacy } })).toBe(legacy);
  });

  it('devolve null sem WebMCP', () => {
    expect(findModelContext({ document: {}, navigator: {} })).toBeNull();
    expect(findModelContext({})).toBeNull();
    expect(
      findModelContext({ navigator: { modelContext: { provideContext: vi.fn() } } }),
    ).toBeNull();
  });
});

describe('registerWebMcpTools', () => {
  it('usa a mudança atual como moveId padrão e executa pela porta', async () => {
    const modelContext = fakeContext();
    const move = { id: 'm1', hint: 'Mudança aberta: Casa.' };
    await registerWebMcpTools(
      modelContext,
      port,
      { uid: 'u1' },
      move,
      new AbortController().signal,
    );
    const tool = modelContext.tools.get('boxes_list_boxes');
    const schema = tool?.inputSchema as {
      required: string[];
      properties: Record<string, { default?: string; description?: string }>;
    };
    expect(schema.required).not.toContain('moveId');
    expect(schema.properties.moveId).toMatchObject({ default: 'm1' });
    expect(schema.properties.moveId?.description).toContain('Mudança aberta: Casa.');
    for (const input of [{}, { moveId: '' }, { moveId: '  ' }]) {
      const result = await tool?.execute(input);
      expect(result?.isError).toBeUndefined();
      expect(result?.content).toEqual([{ type: 'text', text: '{"moveId":"m1"}' }]);
    }
    // Ferramentas sem moveId (move_list) ficam intactas.
    expect(modelContext.tools.get('move_list')?.inputSchema).not.toHaveProperty(
      'properties.moveId',
    );
  });

  it('sem mudança atual mantém moveId obrigatório e valida a entrada', async () => {
    const modelContext = fakeContext();
    await registerWebMcpTools(
      modelContext,
      port,
      { uid: 'u1' },
      null,
      new AbortController().signal,
    );
    const tool = modelContext.tools.get('boxes_list_boxes');
    expect(tool?.inputSchema.required).toContain('moveId');
    expect((await tool?.execute({}))?.isError).toBe(true);
    const blank = await tool?.execute({ moveId: '' });
    expect(blank).toMatchObject({ isError: true });
    expect(JSON.stringify(blank?.content)).toContain('Informe moveId');
  });

  it('abortar desregistra tudo (e chama unregisterTool legado)', async () => {
    const modelContext = { ...fakeContext(), unregisterTool: vi.fn() };
    const controller = new AbortController();
    const names = await registerWebMcpTools(
      modelContext,
      port,
      { uid: 'u1' },
      null,
      controller.signal,
    );
    expect(modelContext.tools.size).toBe(names.length);
    controller.abort();
    expect(modelContext.tools.size).toBe(0);
    expect(modelContext.unregisterTool).toHaveBeenCalledTimes(names.length);
  });

  it('falha ao registrar uma ferramenta não impede as outras', async () => {
    const onError = vi.fn();
    const registered: string[] = [];
    const modelContext: ModelContextLike = {
      registerTool: (tool) => {
        if (tool.name === 'boxes_get_box') throw new Error('duplicada');
        registered.push(tool.name);
      },
    };
    const names = await registerWebMcpTools(
      modelContext,
      port,
      { uid: 'u1' },
      null,
      new AbortController().signal,
      onError,
    );
    expect(names).not.toContain('boxes_get_box');
    expect(names).toEqual(registered);
    expect(onError).toHaveBeenCalledWith('boxes_get_box', expect.any(Error));
  });
});
