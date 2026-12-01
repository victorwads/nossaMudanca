import { describe, expect, it } from 'vitest';
import { sortBoxes } from '../services/boxRepository';
import { createBoxScopeStorage } from '../services/boxScopeStorage';
import {
  createBox,
  matchesBoxFilters,
  nextBoxFilter,
  withContributor,
  NO_BOX_FILTERS,
  type Box,
  type BoxFilters,
} from './box';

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

  it('dono, situação, conteúdo e etiqueta combinam; todos desligados mostram todas', () => {
    const mine = box(1, 't', { contributors: ['a', 'me'] });
    const mineClosed = box(2, 't', { contributors: ['me'], closed: { at: 't', by: 'me' } });
    const other = box(3, 't', { contributors: ['a'], items: [item] });
    const otherClosed = box(4, 't', {
      contributors: ['a'],
      closed: { at: 't', by: 'a' },
      labeledAt: '2026-12-01',
    });
    const all = [mine, mineClosed, other, otherClosed];
    const pick = (filters: Partial<BoxFilters>, uid: string | null = 'me') =>
      all
        .filter((b) => matchesBoxFilters(b, { ...NO_BOX_FILTERS, ...filters }, uid))
        .map((b) => b.sequence);
    expect(pick({})).toEqual([1, 2, 3, 4]);
    expect(pick({ owner: 'mine' })).toEqual([1, 2]);
    expect(pick({ owner: 'others' })).toEqual([3, 4]);
    expect(pick({ status: 'open' })).toEqual([1, 3]);
    expect(pick({ status: 'closed' })).toEqual([2, 4]);
    expect(pick({ content: 'empty' })).toEqual([1, 2, 4]);
    expect(pick({ content: 'filled' })).toEqual([3]);
    expect(pick({ label: 'unlabeled' })).toEqual([1, 2, 3]);
    expect(pick({ label: 'labeled' })).toEqual([4]);
    expect(pick({ owner: 'mine', status: 'open' })).toEqual([1]);
    expect(pick({ owner: 'others', status: 'closed', label: 'labeled', content: 'empty' })).toEqual(
      [4],
    );
    expect(pick({ owner: 'mine' }, null)).toEqual([]);
  });

  it('cada clique avança desligado → A → B → desligado', () => {
    const states = [null, 'open', 'closed', null];
    let current: BoxFilters['status'] = null;
    for (const expected of states.slice(1)) {
      current = nextBoxFilter('status', current);
      expect(current).toBe(expected);
    }
    expect(nextBoxFilter('owner', nextBoxFilter('owner', null))).toBe('others');
    expect(nextBoxFilter('label', 'labeled')).toBeNull();
  });

  it('withContributor inclui o uid uma vez só', () => {
    const base = box(1, 't');
    const once = withContributor(base, 'me');
    expect(once.contributors).toEqual(['me']);
    expect(withContributor(once, 'me')).toBe(once);
    expect(withContributor(base, null)).toBe(base);
  });

  it('lembra a escolha dos filtros', () => {
    const data = new Map<string, string>();
    const storage = createBoxScopeStorage({
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
    });
    expect(storage.get()).toEqual(NO_BOX_FILTERS);
    const chosen: BoxFilters = {
      owner: 'others',
      status: 'closed',
      content: 'filled',
      label: 'labeled',
    };
    storage.set(chosen);
    expect(storage.get()).toEqual(chosen);
    data.set('nossaMudanca.boxes.filters', JSON.stringify({ owner: 'x', status: 'open' }));
    expect(storage.get()).toEqual({ ...NO_BOX_FILTERS, status: 'open' });
  });

  it('migra os booleanos salvos para o primeiro estado de cada filtro', () => {
    const stored = JSON.stringify({
      mineOnly: true,
      openOnly: true,
      emptyOnly: true,
      unlabeledOnly: true,
    });
    const storage = createBoxScopeStorage({
      getItem: (key) => (key === 'nossaMudanca.boxes.filters' ? stored : null),
      setItem: () => undefined,
    });
    expect(storage.get()).toEqual({
      owner: 'mine',
      status: 'open',
      content: 'empty',
      label: 'unlabeled',
    });
  });

  it('migra a escolha antiga "Minhas caixas"', () => {
    const storage = createBoxScopeStorage({
      getItem: (key) => (key === 'nossaMudanca.boxes.scope' ? 'mine' : null),
      setItem: () => undefined,
    });
    expect(storage.get()).toEqual({ ...NO_BOX_FILTERS, owner: 'mine' });
  });
});
