import { describe, expect, it } from 'vitest';
import pt from '../i18n/pt';
import {
  abbreviate,
  buildLabelContent,
  FRAGILE_LABEL_LAYOUT,
  fittedSize,
  fragileLabelText,
  fragileTitleSize,
  labelText,
  type LabelTextFormat,
} from './label';

const format: LabelTextFormat = {
  noItems: 'Sem itens',
  itemLine: (quantity, name) => `${quantity}× ${name}`,
  moreItems: (count) => `Mais ${count}`,
  fragileBadge: 'FRÁGIL',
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

  it('deixa a categoria em branco (sem "Sem categoria") e usa texto padrão sem itens', () => {
    const text = labelText(buildLabelContent({ code: 'CX-002', category: ' ', items: [] }), format);
    expect(text).toEqual({ code: 'CX-002', category: '', lines: ['Sem itens'] });
  });

  it('caixa frágil: até dois itens (a faixa FRÁGIL ocupa a última linha) e selo no texto', () => {
    const items = [
      { name: 'Taça', quantity: 6 },
      { name: 'Prato', quantity: 4 },
      { name: 'Vaso', quantity: 1 },
    ];
    const content = buildLabelContent({
      code: 'CX-003',
      category: '',
      items,
      fragile: { note: '' },
    });
    expect(labelText(content, format)).toEqual({
      code: 'CX-003',
      category: '',
      lines: ['6× Taça', '4× Prato', 'Mais 1'],
      fragile: 'FRÁGIL',
    });
    expect(
      labelText(buildLabelContent({ code: 'CX-004', category: '', items }), format).fragile,
    ).toBeUndefined();
  });

  it('etiqueta FRÁGIL separada: nota da caixa ou aviso padrão, e título no maior tamanho que cabe', () => {
    expect(fragileLabelText({ code: 'CX-001', fragile: null }, pt)).toBeNull();
    expect(fragileLabelText({ code: 'CX-001', fragile: { note: '' } }, pt)).toEqual({
      title: 'FRÁGIL',
      note: 'Cuidado — contém vidro',
      code: 'CX-001',
    });
    expect(fragileLabelText({ code: 'CX-002', fragile: { note: 'Louça' } }, pt)?.note).toBe(
      'Cuidado — louça',
    );
    expect(fragileLabelText({ code: 'CX-002', fragile: { note: 'TV' } }, pt)?.note).toBe(
      'Cuidado — TV',
    );
    expect(
      fragileLabelText({ code: 'CX-002', fragile: { note: 'Cuidado, pesado' } }, pt)?.note,
    ).toBe('Cuidado, pesado');
    const size = fragileTitleSize('FRÁGIL');
    expect(size).toBeGreaterThan(10);
    expect(size).toBeLessThanOrEqual(FRAGILE_LABEL_LAYOUT.title.maxSize);
    expect(fragileTitleSize('FRAGILE')).toBeLessThan(size);
    expect(fittedSize('ABC', 1000, 5)).toBe(5);
  });

  it('abrevia textos longos', () => {
    expect(abbreviate('abcdefghij', 8)).toBe('abcde...');
    expect(abbreviate('curto', 8)).toBe('curto');
  });
});
