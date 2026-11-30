import { describe, expect, it } from 'vitest';
import { matchLegacyPath } from './legacyPaths';

describe('legacy hosting redirects', () => {
  it.each([
    ['/caixas', '/boxes'],
    ['/caixas/etiquetas', '/boxes/labels'],
    ['/caixas/CX-014', '/boxes/CX-014/details'],
    ['/caixas/CX-014/detalhes', '/boxes/CX-014/details'],
    ['/caixas/CX-014/itens', '/boxes/CX-014/items'],
    ['/caixas/CX-014/itens/id%20with%20spaces', '/boxes/CX-014/items/id%20with%20spaces'],
    ['/caixas/CX-014/fotos', '/boxes/CX-014/photos'],
    ['/caixas/CX-014/audios', '/boxes/CX-014/audios'],
    ['/caixas/CX-014/etiqueta', '/boxes/CX-014/label'],
    ['/apartamento', '/home/floor-plan'],
    ['/apartamento/planta', '/home/floor-plan'],
    ['/apartamento/3d', '/home/3d'],
    ['/apartamento/moveis', '/home/furniture'],
    ['/caminhao', '/transport'],
    ['/truck/3d', '/transport/3d'],
    ['/truck/configuration', '/transport/configuration'],
    ['/truck/cargo', '/transport/cargo'],
    ['/truck', '/transport'],
    ['/mudanca', '/move'],
    ['/mudanca/nova', '/move/new'],
    ['/configuracoes', '/settings/appearance'],
    ['/entrar/telefone', '/login/phone'],
    ['/assistente', '/assistant'],
    ['/fases', '/'],
    ['/caixas/CX-014/itens/my%2Fitem/', '/boxes/CX-014/items/my%2Fitem'],
  ])('redirects %s to %s', (from, pathname) => {
    expect(matchLegacyPath(from)).toEqual({ pathname, type: 301 });
  });

  it.each([
    '/boxes',
    '/boxes/CX-014/details',
    '/login/phone',
    '/settings/ai',
    '/mcp',
    '/transport',
    '/transport/cargo',
    '/truck-old',
    '/caixas-old',
  ])('leaves %s unchanged', (pathname) => expect(matchLegacyPath(pathname)).toBeNull());
});
