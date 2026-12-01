import { expect, it } from 'vitest';
import { serializeToolPayload } from './toolPayload.js';

it('prunes all recursive empty values but preserves false, zero and complete text', () => {
  expect(serializeToolPayload({ nil: null, absent: undefined, blank: '', array: [null, '', { nil: null }], object: { nil: null }, evidence: [' x '.repeat(10_000), false, 0] })).toBe(JSON.stringify({ evidence: [' x '.repeat(10_000), false, 0] }));
  expect(serializeToolPayload({ result: { empty: [] } })).toBe('{}');
});
