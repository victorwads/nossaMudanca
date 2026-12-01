import { describe, expect, it } from 'vitest';
import { boxEntries, limitEntries, mediaEntries, numberWithinBox } from './queuePending';

const photo = (boxPath: string, ownerPath: string, id: string) => ({
  path: `${ownerPath}/photos/${id}`,
  boxPath,
  ownerPath,
  storagePath: 'x',
  contentType: 'image/jpeg',
});

describe('queue pending entries', () => {
  it('sorts boxes by numeric code and falls back to the replica name', () => {
    const entries = boxEntries(
      [{ code: 'CX-010' }, { code: 'CX-002', name: 'Livros' }],
      new Map([['CX-010', 'Cozinha']]),
    );
    expect(entries.map(({ boxCode, boxName }) => [boxCode, boxName])).toEqual([
      ['CX-002', 'Livros'],
      ['CX-010', 'Cozinha'],
    ]);
  });

  it('tells box photos from item photos and keeps the origin', () => {
    const box = 'moves/m/boxes/CX-001';
    const entries = mediaEntries(
      [photo(box, `${box}/items/i1`, 'p2'), photo(box, box, 'p1')],
      new Map([['CX-001', 'Livros']]),
    );
    expect(entries.map(({ id, itemId, boxName }) => [id, itemId, boxName])).toEqual([
      [`${box}/items/i1/photos/p2`, 'i1', 'Livros'],
      [`${box}/photos/p1`, undefined, 'Livros'],
    ]);
  });

  it('limits the visible rows and counts the rest', () => {
    expect(limitEntries([1, 2, 3], 2)).toEqual({ shown: [1, 2], more: 1 });
    expect(limitEntries([1], 2)).toEqual({ shown: [1], more: 0 });
  });

  it('numbers entries inside each box', () => {
    const entries = boxEntries([{ code: 'A' }, { code: 'A' }, { code: 'B' }], new Map());
    expect([...numberWithinBox(entries).values()]).toEqual([2, 1]);
  });
});
