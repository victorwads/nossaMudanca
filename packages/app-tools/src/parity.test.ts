import { describe, expect, it } from 'vitest';
import { appToolNames, diffRegisteredTools, missingToolHandlers, toolPortMethods } from './index.js';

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
