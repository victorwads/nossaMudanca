import { describe, expect, it } from 'vitest';
import { normalizeMoveName, pickCurrentMove, validateMemberUid, type Move } from './move';

const move = (id: string, createdAt: string): Move => ({
  id,
  name: id,
  members: ['u1'],
  createdBy: 'u1',
  createdAt,
});

describe('mudanças', () => {
  it('normaliza o nome', () => {
    expect(normalizeMoveName('  Nossa   mudança ')).toBe('Nossa mudança');
  });

  it('valida o UID de um novo membro', () => {
    const current = move('m1', '2025-01-01');
    expect(validateMemberUid(current, ' ')).toBe('empty');
    expect(validateMemberUid(current, 'a b')).toBe('invalid');
    expect(validateMemberUid(current, 'u1')).toBe('duplicate');
    expect(validateMemberUid(current, 'u2')).toBeNull();
  });

  it('prefere a última mudança usada e depois a mais recente', () => {
    const moves = [move('a', '2025-01-01'), move('b', '2025-02-01')];
    expect(pickCurrentMove(moves, 'a')?.id).toBe('a');
    expect(pickCurrentMove(moves, 'x')?.id).toBe('b');
    expect(pickCurrentMove([], null)).toBeNull();
  });
});
