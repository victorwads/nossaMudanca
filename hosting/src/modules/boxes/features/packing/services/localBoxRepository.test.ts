import { describe, expect, it } from 'vitest';
import { addItem, boxKind, suggestedPrefix } from '../models/box';
import { createLocalBoxRepository, LOCAL_BOXES_KEY } from './localBoxRepository';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

const now = () => '2025-01-01T00:00:00.000Z';

describe('createLocalBoxRepository', () => {
  it('cria caixas com códigos sequenciais e lista da mais recente para a mais antiga', async () => {
    const repository = createLocalBoxRepository(memoryStorage(), now);
    await repository.create();
    await repository.create({ widthCm: 40, heightCm: 30, depthCm: 30 });
    const boxes = await repository.list();
    expect(boxes.map((box) => box.code)).toEqual(['CX-002', 'CX-001']);
    expect(boxes[0]?.dimensions).toEqual({ widthCm: 40, heightCm: 30, depthCm: 30 });
  });

  it('não reutiliza códigos de caixas excluídas', async () => {
    const repository = createLocalBoxRepository(memoryStorage(), now);
    await repository.create();
    const second = await repository.create();
    await repository.remove(second.code);
    const third = await repository.create();
    expect(third.code).toBe('CX-003');
  });

  it('salva a caixa mãe e lê dados antigos sem o campo', async () => {
    const storage = memoryStorage();
    const repository = createLocalBoxRepository(storage, now);
    const mother = await repository.create();
    const child = await repository.create();
    expect(child.parentBoxCode).toBeNull();
    await repository.saveBox({ ...child, parentBoxCode: mother.code });
    expect((await repository.get(child.code))?.parentBoxCode).toBe(mother.code);
    const raw = JSON.parse(storage.getItem(LOCAL_BOXES_KEY) ?? '{}') as {
      boxes: Record<string, unknown>[];
    };
    raw.boxes.forEach((box) => delete box.parentBoxCode);
    storage.setItem(LOCAL_BOXES_KEY, JSON.stringify(raw));
    expect((await repository.get(child.code))?.parentBoxCode).toBeNull();
  });

  it('salva e recupera itens', async () => {
    const repository = createLocalBoxRepository(memoryStorage(), now);
    const box = await repository.create();
    const next = addItem(box, { name: 'Panela', quantity: 2 }, now(), () => 'i1');
    const [item] = next.items;
    if (!item) throw new Error('item');
    await repository.saveItem(next, item);
    expect((await repository.get('CX-001'))?.items).toEqual(next.items);
    await repository.removeItem({ ...next, items: [] }, 'i1');
    expect((await repository.get('CX-001'))?.items).toEqual([]);
    expect(await repository.get('CX-999')).toBeNull();
  });
});

describe('prefixos CX/CR/CI e troca de código (local)', () => {
  it('sequências por prefixo, troca com redirecionamento e filhas atualizadas', async () => {
    const repository = createLocalBoxRepository(memoryStorage(), now);
    const mother = await repository.create();
    const car = await repository.create(null, 'CR');
    expect([mother.code, car.code, car.transport]).toEqual(['CX-001', 'CR-001', 'car']);
    const child = await repository.create();
    await repository.saveBox({ ...child, parentBoxCode: mother.code });
    expect(suggestedPrefix({ ...child, parentBoxCode: mother.code })).toBe('CI');
    expect(await repository.previewCode('CI')).toBe('CI-001');
    const inner = await repository.changeCode({ ...child, parentBoxCode: mother.code }, 'CI');
    expect(inner.code).toBe('CI-001');
    expect(boxKind(inner)).toBe('internal');
    expect((await repository.get(child.code))?.code).toBe('CI-001');
    const moved = await repository.changeCode(mother, 'CR');
    expect(moved).toMatchObject({ code: 'CR-002', transport: 'car' });
    expect((await repository.get('CI-001'))?.parentBoxCode).toBe('CR-002');
    expect((await repository.create()).code).toBe('CX-003');
  });
});
