import { describe, expect, it } from 'vitest';
import { sortBoxes } from '../services/boxRepository';
import { createBoxScopeStorage } from '../services/boxScopeStorage';
import { createBox, matchesBoxFilters, withContributor, type Box } from './box';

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

  it('"Só minhas" e "Só abertas" combinam; ambos desligados mostram todas', () => {
    const mine = box(1, 't', { contributors: ['a', 'me'] });
    const mineClosed = box(2, 't', {
      contributors: ['me'],
      closed: { at: 't', by: 'me' },
    });
    const other = box(3, 't', { contributors: ['a'] });
    const otherClosed = box(4, 't', { contributors: ['a'], closed: { at: 't', by: 'a' } });
    const all = [mine, mineClosed, other, otherClosed];
    const pick = (
      filters: { mineOnly: boolean; openOnly: boolean; emptyOnly?: boolean },
      uid: string | null = 'me',
    ) =>
      all
        .filter((b) => matchesBoxFilters(b, { emptyOnly: false, ...filters }, uid))
        .map((b) => b.sequence);
    expect(pick({ mineOnly: false, openOnly: false })).toEqual([1, 2, 3, 4]);
    expect(pick({ mineOnly: true, openOnly: false })).toEqual([1, 2]);
    expect(pick({ mineOnly: false, openOnly: true })).toEqual([1, 3]);
    expect(pick({ mineOnly: true, openOnly: true })).toEqual([1]);
    expect(pick({ mineOnly: true, openOnly: false }, null)).toEqual([]);
  });

  it('"Só vazias" mostra só caixas sem itens e combina com os outros filtros', () => {
    const empty = box(1, 't', { contributors: ['me'] });
    const filled = box(2, 't', {
      contributors: ['me'],
      items: [{ id: 'i', name: 'Panela', quantity: 1 }] as never,
    });
    const emptyClosed = box(3, 't', { contributors: ['a'], closed: { at: 't', by: 'a' } });
    const pick = (filters: Partial<{ mineOnly: boolean; openOnly: boolean; emptyOnly: boolean }>) =>
      [empty, filled, emptyClosed]
        .filter((b) =>
          matchesBoxFilters(
            b,
            { mineOnly: false, openOnly: false, emptyOnly: false, ...filters },
            'me',
          ),
        )
        .map((b) => b.sequence);
    expect(pick({ emptyOnly: true })).toEqual([1, 3]);
    expect(pick({ emptyOnly: true, openOnly: true })).toEqual([1]);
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
    expect(storage.get()).toEqual({ mineOnly: false, openOnly: false, emptyOnly: false });
    storage.set({ mineOnly: true, openOnly: true, emptyOnly: true });
    expect(storage.get()).toEqual({ mineOnly: true, openOnly: true, emptyOnly: true });
  });

  it('migra a escolha antiga "Minhas caixas"', () => {
    const storage = createBoxScopeStorage({
      getItem: (key) => (key === 'nossaMudanca.boxes.scope' ? 'mine' : null),
      setItem: () => undefined,
    });
    expect(storage.get()).toEqual({ mineOnly: true, openOnly: false, emptyOnly: false });
  });
});
