import { describe, expect, it } from 'vitest';
import {
  encodeMemberInvite,
  initialMembers,
  normalizeMoveName,
  parseMemberInvite,
  pickCurrentMove,
  profileNeedsUpdate,
  validateMemberUid,
  type Move,
} from './move';

const move = (id: string, createdAt: string): Move => ({
  id,
  name: id,
  origin: { address: '', scheduledAt: '' },
  destination: { address: '', scheduledAt: '' },
  members: ['u1'],
  memberProfiles: { u1: { name: 'Ana' } },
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

  it('detecta perfil ausente ou desatualizado', () => {
    const current = move('m1', '2025-01-01');
    expect(profileNeedsUpdate(current, 'u1', { name: 'Ana' })).toBe(false);
    expect(profileNeedsUpdate(current, 'u1', { name: 'Ana Maria' })).toBe(true);
    expect(profileNeedsUpdate(current, 'u2', { name: 'Bia' })).toBe(true);
  });

  it('lê o QR de convite em JSON ou UID puro', () => {
    expect(parseMemberInvite(encodeMemberInvite({ uid: 'abc', name: 'Bia' }))).toEqual({
      uid: 'abc',
      name: 'Bia',
    });
    expect(parseMemberInvite('abc123')).toEqual({ uid: 'abc123', name: null });
    expect(parseMemberInvite('{"name":"x"}')).toBeNull();
    expect(parseMemberInvite('https://exemplo.com/a b')).toBeNull();
  });

  it('monta membros iniciais com o criador primeiro e sem duplicatas', () => {
    const result = initialMembers('u1', { name: 'Ana' }, [
      { uid: 'u2', name: 'Bia' },
      { uid: 'u1', name: 'Outra' },
      { uid: 'u3', name: null },
    ]);
    expect(result.members).toEqual(['u1', 'u2', 'u3']);
    expect(result.memberProfiles).toEqual({ u1: { name: 'Ana' }, u2: { name: 'Bia' } });
  });

  it('prefere a última mudança usada e depois a mais recente', () => {
    const moves = [move('a', '2025-01-01'), move('b', '2025-02-01')];
    expect(pickCurrentMove(moves, 'a')?.id).toBe('a');
    expect(pickCurrentMove(moves, 'x')?.id).toBe('b');
    expect(pickCurrentMove([], null)).toBeNull();
  });
});
