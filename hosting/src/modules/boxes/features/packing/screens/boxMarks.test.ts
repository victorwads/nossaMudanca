import { describe, expect, it } from 'vitest';
import pt from '../i18n/pt';
import { addItem, createBox } from '../models/box';
import { boxMarks, emptyBoxMark } from './boxMarks';

const NOW = '2025-01-01T00:00:00.000Z';

describe('marcas da caixa', () => {
  it('caixa sem itens ganha a marca de vazia; com item, não', () => {
    const box = createBox(1, NOW);
    expect(emptyBoxMark(box, pt.marks)).toEqual([
      { tone: 'empty', label: 'Caixa vazia — sem itens', caption: 'caixa vazia' },
    ]);
    const filled = addItem(box, { name: 'Copo', quantity: 1 }, NOW, () => 'i1');
    expect(emptyBoxMark(filled, pt.marks)).toEqual([]);
  });

  it('fechada e pendente com tempo decorrido', () => {
    const box = {
      ...createBox(1, NOW),
      audioCount: 1,
      aiReviewStatus: 'pending' as const,
      aiReviewChangedAt: NOW,
      closed: { at: NOW, by: 'u1' },
    };
    expect(boxMarks(box, pt.marks).map((mark) => mark.tone)).toEqual(['success', 'pending']);
    expect(boxMarks({ ...box, aiReviewStatus: 'validated', closed: null }, pt.marks)).toEqual([]);
  });
});
