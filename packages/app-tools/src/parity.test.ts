import { describe, expect, it } from 'vitest';
import { appToolNames, appTools, diffRegisteredTools, missingToolHandlers, toolPortMethods } from './index.js';

describe('tool documentation', () => {
  it.each(appTools)('$name has a readable title and a valid example', (tool) => {
    expect(tool.title).toMatch(/^[A-Z][A-Za-z0-9]*( [A-Za-z0-9]+)+$/);
    expect(tool.description.trim()).not.toBe('');
    expect(tool.input.safeParse(JSON.parse(JSON.stringify(tool.example))).success).toBe(true);
  });
});

describe('guarda de paridade', () => {
  it('cada ferramenta chama um método próprio da porta', () => {
    const methods = Object.values(toolPortMethods());
    expect(methods).toHaveLength(appToolNames.length);
    expect(new Set(methods).size).toBe(methods.length);
  });

  it('aponta métodos que faltam na implementação', () => {
    expect(missingToolHandlers({ listMoves: () => undefined })).toEqual(appToolNames.filter((name) => name !== 'list_moves'));
    const full = Object.fromEntries(Object.values(toolPortMethods()).map((method) => [method, () => undefined]));
    expect(missingToolHandlers(full)).toEqual([]);
  });

  it('compara nomes registrados com os declarados', () => {
    expect(diffRegisteredTools([...appToolNames.slice(1), 'extra'])).toEqual({ missing: [appToolNames[0]], unexpected: ['extra'] });
  });
});
