import { describe, expect, it } from 'vitest';
import { roomSchema } from '../schemas.js';

const room = { id: 'room', name: 'Room', kind: 'living', x: 0, y: 0, width: 4, depth: 3 };
const wall = { id: 'n', a: { x: 0, y: 0 }, b: { x: 4, y: 0 }, thickness: 0.18 };
const window = { wallId: 'n', type: 'window', offset: 1, sill: 0.9, width: 1.2, height: 1.4 };

describe('room architecture', () => {
  it('does not add fields to legacy segments', () => {
    const legacy = { ...room, walls: [{ a: wall.a, b: wall.b }] };
    expect(roomSchema.parse(legacy)).toEqual(legacy);
  });
  it('preserves architectural data and rejects dangling, duplicate or overflowing openings', () => {
    const valid = { ...room, walls: [wall], openings: [window] };
    expect(roomSchema.parse(valid)).toEqual(valid);
    for (const invalid of [
      { ...valid, walls: [wall, wall] },
      { ...valid, walls: [{ ...wall, kind: 'railing' }] },
      { ...valid, walls: [{ ...wall, kind: 'half' }] },
      { ...valid, openings: [{ ...window, wallId: 'missing' }] },
      { ...valid, openings: [{ ...window, offset: 3 }] },
      { ...valid, openings: [{ ...window, sill: 1.2 }] },
    ])
      expect(roomSchema.safeParse(invalid).success).toBe(false);
  });
});
