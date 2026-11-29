import { describe, expect, it } from 'vitest';
import { sortBoxes } from '../services/boxRepository';
import { createBoxScopeStorage } from '../services/boxScopeStorage';
import { createBox, inBoxScope, withContributor, type Box } from './box';

const item = {
  id: 'i',
  name: 'Pratos',
  quantity: 1,
  description: '',
  photoCount: 0,
  createdAt: '',
};

function box(sequence: number, updatedAt: string, extra: Partial<Box> = {}): Box {
  return { ...createBox(sequence, '2026-01-01T00:00:00.000Z'), updatedAt, ...extra };
}

describe('ordem e filtro da lista de caixas', () => {
  it('abertas com itens → vazias → fechadas, cada grupo por updatedAt desc', () => {
    const closedOld = box(1, '2026-01-02', {
      items: [item],
      closed: { at: '2026-01-02', by: 'u' },
    });
    const closedNew = box(2, '2026-01-09', { closed: { at: '2026-01-09', by: 'u' } });
    const emptyOld = box(3, '2026-01-03');
    const emptyNew = box(4, '2026-01-08');
    const fullOld = box(5, '2026-01-04', { items: [item] });
    const fullNew = box(6, '2026-01-07', { items: [item] });
    const order = sortBoxes([closedOld, emptyOld, fullOld, closedNew, emptyNew, fullNew]).map(
      (b) => b.sequence,
    );
    expect(order).toEqual([6, 5, 4, 3, 2, 1]);
  });

  it('"Minhas caixas" mostra só as caixas em que o usuário contribuiu', () => {
    const mine = box(1, 't', { contributors: ['a', 'me'] });
    const other = box(2, 't', { contributors: ['a'] });
    expect([mine, other].filter((b) => inBoxScope(b, 'mine', 'me'))).toEqual([mine]);
    expect([mine, other].filter((b) => inBoxScope(b, 'all', 'me'))).toHaveLength(2);
    expect(inBoxScope(mine, 'mine', null)).toBe(false);
  });

  it('withContributor inclui o uid uma vez só', () => {
    const base = box(1, 't');
    const once = withContributor(base, 'me');
    expect(once.contributors).toEqual(['me']);
    expect(withContributor(once, 'me')).toBe(once);
    expect(withContributor(base, null)).toBe(base);
  });

  it('lembra a escolha do filtro', () => {
    const data = new Map<string, string>();
    const storage = createBoxScopeStorage({
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
    });
    expect(storage.get()).toBe('all');
    storage.set('mine');
    expect(storage.get()).toBe('mine');
  });
});
