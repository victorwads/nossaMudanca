import { expect, it } from 'vitest';
import type { BoxForReview } from '@nossa-mudanca/app-tools';
import { parseReviewPlan } from './reviewPlan';
import { reviewProviderOrder } from './reviewModel';

const box: BoxForReview = {
  code: 'CX-001',
  name: '',
  category: '',
  aiReview: { status: 'pending' },
  expectedContentChangedAt: null,
  photos: [],
  audios: [],
  items: [{ id: 'abc', name: 'Café', quantity: 1, description: '' }],
};

it('never sends automatically to cloud without separate consent', () => {
  expect(reviewProviderOrder('auto', true, false)).toEqual(['gemini-nano-local']);
  expect(reviewProviderOrder('auto', false, false)).toEqual([]);
  expect(reviewProviderOrder('google-vertex', true, false)).toEqual([]);
  expect(reviewProviderOrder('google-ai-studio', false, true)).toEqual(['google-ai-studio']);
  expect(reviewProviderOrder('gemini-nano-local', false, true)).toEqual([]);
  expect(reviewProviderOrder('auto', false, true)).toEqual(['google-vertex', 'google-ai-studio']);
});

it('accepts distinct additions and corrections, but rejects removals, duplicates and foreign IDs', () => {
  const plan = {
    additions: [{ name: 'Xícara', quantity: 2, description: '' }],
    updates: [{ id: 'abc', quantity: 3 }],
  };
  expect(parseReviewPlan(JSON.stringify(plan), box)).toEqual(plan);
  for (const invalid of [
    { ...plan, removals: ['abc'] },
    { ...plan, additions: [{ name: 'Cafe', quantity: 2, description: '' }] },
    { ...plan, updates: [{ id: 'other', quantity: 2 }] },
  ]) {
    expect(() => parseReviewPlan(JSON.stringify(invalid), box)).toThrow('invalidResponse');
  }
});
