import { describe, expect, it } from 'vitest';
import { entries, searchEntries } from './reference';
describe('catalog reference', () => {
  it('exposes a unique address for every export, including duplicate names across groups', () => {
    expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length);
    expect(searchEntries('FileButton').map((e) => e.id)).toEqual([
      'forms-FileButton',
      'media-FileButton',
    ]);
  });
  it('matches component, module and prop regardless of case or whitespace', () => {
    expect(searchEntries('  @design/forms   eRRoR  ').map((e) => e.name)).toEqual(['TextField']);
    expect(searchEntries('no-such-prop')).toEqual([]);
    expect(searchEntries('  ')).toEqual(entries);
  });
});
