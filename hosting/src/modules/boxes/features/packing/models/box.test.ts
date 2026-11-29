import { describe, expect, it } from 'vitest';
import {
  addItem,
  aiReviewOf,
  setMediaCount,
  setClosed,
  changeItemQuantity,
  childBoxesOf,
  parentCandidates,
  setParentBox,
  boxDisplayName,
  createBox,
  formatBoxCode,
  matchesBoxQuery,
  renameItem,
  setName,
  nextBoxSequence,
  parseItemInput,
  parseBoxSequence,
  parseDimensions,
  removeItem,
  setCategory,
  totalUnits,
  type Box,
} from './box';

const NOW = '2025-01-01T00:00:00.000Z';
const ids = () => {
  let n = 0;
  return () => `item-${++n}`;
};

describe('códigos de caixa', () => {
  it('formata com prefixo e três dígitos', () => {
    expect(formatBoxCode(1)).toBe('CX-001');
    expect(formatBoxCode(42)).toBe('CX-042');
    expect(formatBoxCode(1234)).toBe('CX-1234');
  });

  it('rejeita sequência inválida', () => {
    expect(() => formatBoxCode(0)).toThrow(RangeError);
    expect(() => formatBoxCode(1.5)).toThrow(RangeError);
  });

  it('lê a sequência do código', () => {
    expect(parseBoxSequence('CX-007')).toBe(7);
    expect(parseBoxSequence('cx-12')).toBe(12);
    expect(parseBoxSequence('ABC')).toBeNull();
  });

  it('calcula a próxima sequência a partir da maior existente', () => {
    expect(nextBoxSequence([])).toBe(1);
    expect(nextBoxSequence([{ sequence: 1 }, { sequence: 5 }, { sequence: 3 }])).toBe(6);
  });
});

describe('itens da caixa', () => {
  it('adiciona itens e soma quantidades de nomes iguais', () => {
    const newId = ids();
    let box = createBox(1, NOW);
    box = addItem(box, { name: ' Cabo  HDMI ', quantity: 2 }, NOW, newId);
    box = addItem(box, { name: 'cabo hdmi', quantity: 1 }, NOW, newId);
    box = addItem(box, { name: 'Pilhas', quantity: 4 }, NOW, newId);
    expect(box.items.map(({ id, name, quantity }) => ({ id, name, quantity }))).toEqual([
      { id: 'item-1', name: 'Cabo HDMI', quantity: 3 },
      { id: 'item-2', name: 'Pilhas', quantity: 4 },
    ]);
    expect(box.items[0]).toMatchObject({ description: '', photoCount: 0, createdAt: NOW });
    expect(totalUnits(box)).toBe(7);
  });

  it('rejeita nome vazio ou quantidade inválida', () => {
    const box = createBox(1, NOW);
    expect(() => addItem(box, { name: '  ', quantity: 1 }, NOW, ids())).toThrow(RangeError);
    expect(() => addItem(box, { name: 'Copo', quantity: 0 }, NOW, ids())).toThrow(RangeError);
  });

  it('altera quantidade e remove ao chegar a zero', () => {
    let box = addItem(createBox(1, NOW), { name: 'Copo', quantity: 2 }, NOW, ids());
    box = changeItemQuantity(box, 'item-1', 5, NOW);
    expect(box.items[0]?.quantity).toBe(5);
    box = changeItemQuantity(box, 'item-1', 0, NOW);
    expect(box.items).toHaveLength(0);
  });

  it('remove item pelo id', () => {
    const box = addItem(createBox(1, NOW), { name: 'Copo', quantity: 1 }, NOW, ids());
    expect(removeItem(box, 'item-1', NOW).items).toEqual([]);
  });

  it('normaliza a categoria', () => {
    expect(setCategory(createBox(1, NOW), '  Cozinha ', NOW).category).toBe('Cozinha');
    const named = setName(createBox(1, NOW), '  Panelas   da vó ', NOW);
    expect(named.name).toBe('Panelas da vó');
    expect(boxDisplayName(named)).toBe('Panelas da vó');
    expect(boxDisplayName(createBox(2, NOW))).toBe('CX-002');
    expect(matchesBoxQuery(named, 'panelas')).toBe(true);
  });
});

describe('medidas', () => {
  it('aceita todas vazias como sem medidas', () => {
    expect(parseDimensions({ width: '', height: ' ', depth: '' })).toEqual({
      ok: true,
      value: null,
    });
  });

  it('aceita números com vírgula', () => {
    expect(parseDimensions({ width: '40', height: '30,5', depth: '25' })).toEqual({
      ok: true,
      value: { widthCm: 40, heightCm: 30.5, depthCm: 25 },
    });
  });

  it('rejeita medidas incompletas ou inválidas', () => {
    expect(parseDimensions({ width: '40', height: '', depth: '25' })).toEqual({
      ok: false,
      error: 'incomplete',
    });
    expect(parseDimensions({ width: '40', height: '-1', depth: 'x' })).toEqual({
      ok: false,
      error: 'invalid',
    });
  });
});

describe('texto do item', () => {
  it('usa o número inicial como quantidade', () => {
    expect(parseItemInput('2 cabos HDMI')).toEqual({ name: 'cabos HDMI', quantity: 2 });
    expect(parseItemInput('3x copos')).toEqual({ name: 'copos', quantity: 3 });
    expect(parseItemInput('10 × pratos')).toEqual({ name: 'pratos', quantity: 10 });
  });

  it('mantém o texto quando não começa com quantidade', () => {
    expect(parseItemInput('cabo HDMI 2.0')).toEqual({ name: 'cabo HDMI 2.0', quantity: null });
    expect(parseItemInput('3D óculos')).toEqual({ name: '3D óculos', quantity: null });
    expect(parseItemInput('3xícaras')).toEqual({ name: '3xícaras', quantity: null });
    expect(parseItemInput('0 coisas')).toEqual({ name: '0 coisas', quantity: null });
  });
});

describe('busca', () => {
  it('encontra por código, categoria e item sem acentos', () => {
    let box = setCategory(createBox(3, NOW), 'Eletrônicos', NOW);
    box = addItem(box, { name: 'Cabo HDMI', quantity: 1 }, NOW, ids());
    expect(matchesBoxQuery(box, 'cx-003')).toBe(true);
    expect(matchesBoxQuery(box, 'eletronicos')).toBe(true);
    expect(matchesBoxQuery(box, 'hdmi')).toBe(true);
    expect(matchesBoxQuery(box, 'panela')).toBe(false);
  });
});

describe('renomear item', () => {
  it('normaliza e ignora nome vazio', () => {
    const box = addItem(createBox(1, NOW), { name: 'Copo', quantity: 1 }, NOW, () => 'i1');
    expect(renameItem(box, 'i1', '  Copo  azul ', NOW).items[0]?.name).toBe('Copo azul');
    expect(renameItem(box, 'i1', '   ', NOW)).toBe(box);
  });
});

describe('revisão da IA', () => {
  it('sem status: pendente só se houver mídia', () => {
    const box = createBox(1, NOW);
    expect(box.aiReviewStatus).toBeNull();
    expect(aiReviewOf(box)).toBeNull();
    expect(aiReviewOf({ ...box, audioCount: 1 })).toBe('pending');
    const withItem = addItem(box, { name: 'Copo', quantity: 1 }, NOW, () => 'i1');
    expect(
      aiReviewOf(setMediaCount(withItem, { itemPhotos: { itemId: 'i1', count: 1 } }, NOW)),
    ).toBe('pending');
  });

  it('usa o status gravado e volta a pendente quando a mídia muda', () => {
    const validated = { ...createBox(1, NOW), photoCount: 2, aiReviewStatus: 'validated' as const };
    expect(aiReviewOf(validated)).toBe('validated');
    expect(setMediaCount(validated, { photoCount: 2 }, NOW)).toBe(validated);
    const changed = setMediaCount(validated, { photoCount: 1 }, '2025-03-01T00:00:00.000Z');
    expect(changed.aiReviewStatus).toBe('pending');
    expect(changed.aiReviewChangedAt).toBe('2025-03-01T00:00:00.000Z');
    expect(setMediaCount(validated, { audioCount: 1 }, NOW).aiReviewStatus).toBe('pending');
  });
});

describe('caixa dentro de caixa', () => {
  const later = '2025-01-02T00:00:00.000Z';
  const [a, b, c] = [1, 2, 3].map((sequence) => createBox(sequence, NOW)) as [Box, Box, Box];
  const boxes = [a, { ...b, parentBoxCode: a.code }, { ...c, parentBoxCode: b.code }];

  it('coloca e tira de dentro de outra caixa', () => {
    const inside = setParentBox(c, a.code, boxes, later);
    expect(inside).toEqual({ ok: true, box: { ...c, parentBoxCode: a.code, updatedAt: later } });
    const out = setParentBox({ ...c, parentBoxCode: a.code }, '', boxes, later);
    expect(out.ok && out.box.parentBoxCode).toBeNull();
    expect(setParentBox(a, null, boxes, later)).toEqual({ ok: true, box: a });
  });

  it('recusa a própria caixa e ciclos', () => {
    expect(setParentBox(a, a.code, boxes, later)).toEqual({ ok: false, error: 'self' });
    expect(setParentBox(a, c.code, boxes, later)).toEqual({ ok: false, error: 'cycle' });
    expect(setParentBox(a, b.code, boxes, later)).toEqual({ ok: false, error: 'cycle' });
  });

  it('lista candidatas sem a própria caixa nem as que estão dentro dela', () => {
    expect(parentCandidates(a, boxes).map((box) => box.code)).toEqual([]);
    expect(parentCandidates(c, boxes).map((box) => box.code)).toEqual([a.code, b.code]);
    expect(parentCandidates(b, boxes).map((box) => box.code)).toEqual([a.code]);
  });

  it('lista as caixas filhas diretas', () => {
    expect(childBoxesOf(a.code, boxes).map((box) => box.code)).toEqual([b.code]);
    expect(childBoxesOf(c.code, boxes)).toEqual([]);
  });
});

describe('caixa fechada', () => {
  it('fecha com data e reabre', () => {
    const box = createBox(1, NOW);
    expect(box.closed).toBeNull();
    const closed = setClosed(box, true, '2025-02-01T00:00:00.000Z');
    expect(closed.closed).toEqual({ at: '2025-02-01T00:00:00.000Z', by: null });
    expect(setClosed(closed, true, NOW)).toBe(closed);
    expect(setClosed(closed, false, NOW).closed).toBeNull();
  });
});
