import { describe, expect, it } from 'vitest';
import { abbreviate, buildLabelContent, labelText, type LabelTextFormat } from './label';

const format: LabelTextFormat = {
  noCategory: 'Sem categoria',
  noItems: 'Sem itens',
  itemLine: (quantity, name) => `${quantity}× ${name}`,
  moreItems: (count) => `Mais ${count}`,
};

describe('etiqueta de caixa', () => {
  it('mostra até três itens e resume o restante', () => {
    const content = buildLabelContent({
      code: 'CX-001',
      category: 'Cozinha',
      items: [
        { name: 'Panela', quantity: 2 },
        { name: 'Copo', quantity: 6 },
        { name: 'Prato', quantity: 4 },
        { name: 'Talheres', quantity: 1 },
        { name: 'Pano', quantity: 3 },
      ],
    });
    expect(content.qrValue).toBe('CX-001');
    expect(content.items).toHaveLength(3);
    expect(content.hiddenCount).toBe(2);
    expect(labelText(content, format)).toEqual({
      code: 'CX-001',
      category: 'Cozinha',
      lines: ['2× Panela', '6× Copo', '4× Prato', 'Mais 2'],
    });
  });

  it('usa textos padrão sem categoria e sem itens', () => {
    const text = labelText(buildLabelContent({ code: 'CX-002', category: ' ', items: [] }), format);
    expect(text).toEqual({ code: 'CX-002', category: 'Sem categoria', lines: ['Sem itens'] });
  });

  it('abrevia textos longos', () => {
    expect(abbreviate('abcdefghij', 8)).toBe('abcde...');
    expect(abbreviate('curto', 8)).toBe('curto');
  });
});
