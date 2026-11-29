import { describe, expect, it } from 'vitest';
import { addItem } from '../models/box';
import { createLocalBoxRepository } from './localBoxRepository';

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
