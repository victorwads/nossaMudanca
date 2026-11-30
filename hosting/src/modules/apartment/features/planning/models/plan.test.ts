import { describe, expect, it } from 'vitest';
import { apartmentPlanSchema, importApartmentJson } from '@nossa-mudanca/planner-core';
import {
  addFurniture,
  draftOf,
  exportFileName,
  furnitureByRoom,
  moveFurniture,
  nextFurnitureId,
  parseDraft,
  removeFurniture,
  rotateFurniture,
  roomCenter,
  toJsonPlan,
  toViewRotation,
  updateFurniture,
  warningsById,
} from './plan';
import { createLocalPlanRepository } from '../services/localPlanRepository';

const plan = apartmentPlanSchema.parse({
  version: 1,
  name: 'Synthetic apartment',
  rooms: [
    { id: 'living', name: 'Living room', kind: 'living', x: 0, y: 0, width: 4, depth: 4 },
    { id: 'bed', name: 'Bedroom', kind: 'bedroom', x: 4, y: 0, width: 4, depth: 3 },
  ],
  furniture: [
    {
      id: 'desk',
      name: 'Desk',
      kind: 'furniture',
      roomId: 'living',
      w: 1.2,
      d: 0.6,
      h: 0.8,
      x: 2,
      z: 2,
      rotation: 0,
      modelId: 'desk',
    },
  ],
});
const first = plan.furniture[0]!;

describe('plano do apartamento', () => {
  it('mover atualiza o centro e o cômodo onde o móvel ficou', () => {
    const target = plan.rooms.find((room) => room.id !== first.roomId)!;
    const center = roomCenter(target);
    const moved = moveFurniture(plan, first.id, center.x, center.z);
    const item = moved.furniture[0]!;
    expect(item.x).toBeCloseTo(center.x);
    expect(item.roomId).toBe(target.id);
    expect(plan.furniture[0]).toBe(first);
  });

  it('converte a rotação entre a visualização e o planner-core', () => {
    expect(toViewRotation(90)).toBe(270);
    expect(toViewRotation(0)).toBe(0);
    expect(rotateFurniture(plan, first.id, 90).furniture[0]!.rotation).toBe(270);
  });

  it('valida o rascunho em cm e converte para metros', () => {
    const draft = { ...draftOf(first), w: '180', d: '90,5', h: '75' };
    const parsed = parseDraft(draft);
    expect(parsed).toMatchObject({ ok: true, value: { w: 1.8, d: 0.905, h: 0.75 } });
    expect(parseDraft({ ...draft, name: ' ' })).toEqual({ ok: false, error: 'name' });
    expect(parseDraft({ ...draft, h: '0' })).toEqual({ ok: false, error: 'dimensions' });
  });

  it('adiciona, edita e remove móveis mantendo o plano válido', () => {
    const room = plan.rooms[1]!;
    const fields = {
      name: 'Rack',
      w: 1.6,
      d: 0.4,
      h: 0.5,
      roomId: room.id,
      transport: 'none' as const,
    };
    const id = nextFurnitureId(plan, 1);
    const added = addFurniture(plan, id, fields);
    expect(added.furniture.at(-1)).toMatchObject({ id, roomId: room.id, ...roomCenter(room) });
    const edited = updateFurniture(added, id, { ...fields, roomId: null, transport: 'truck' });
    expect(edited.furniture.at(-1)).not.toHaveProperty('roomId');
    expect(edited.furniture.at(-1)?.transport).toBe('truck');
    expect(importApartmentJson(toJsonPlan(edited)).ok).toBe(true);
    expect(removeFurniture(edited, id).furniture).toHaveLength(plan.furniture.length);
  });

  it('agrupa por cômodo e agrupa avisos por móvel', () => {
    const groups = furnitureByRoom(plan);
    expect(groups.reduce((sum, group) => sum + group.furniture.length, 0)).toBe(
      plan.furniture.length,
    );
    const far = moveFurniture(plan, first.id, 999, 999);
    expect(warningsById(far).get(first.id)?.[0]?.kind).toBe('outside-plan');
  });

  it('gera nome de arquivo sem acentos', () => {
    expect(exportFileName({ ...plan, name: 'Apê Novo (Teste)' })).toBe('ape-novo-teste.json');
  });

  it('salva e lê o plano no armazenamento local', async () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    };
    const repository = createLocalPlanRepository(storage);
    expect(await repository.get()).toBeNull();
    await repository.save(plan);
    expect((await repository.get())?.furniture).toHaveLength(plan.furniture.length);
    await repository.remove();
    expect(await repository.get()).toBeNull();
  });
});
