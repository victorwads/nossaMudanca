import { describe, expect, it } from 'vitest';
import { apartmentPlanSchema } from '../schemas.js';
import { syntheticPlan } from '../test/planFixture.js';
import { importApartmentJson, parseApartmentPlan } from './importers.js';

describe('importação', () => {
  it('migra transporte legado na leitura e preserva a aparência', () => {
    const plan = syntheticPlan();
    const sample = plan.furniture[0]!;
    const parsed = apartmentPlanSchema.parse({
      ...plan,
      furniture: [
        { ...sample, transport: undefined, goesInTruck: true },
        {
          ...sample,
          id: 'second',
          transport: 'car',
          goesInTruck: true,
          modelId: 'sofa',
          materialOverrides: { upholstery: 'linen' },
        },
      ],
    });
    expect(parsed.furniture[0]).toMatchObject({ transport: 'truck' });
    expect(parsed.furniture[0]).not.toHaveProperty('goesInTruck');
    expect(parsed.furniture[1]).toMatchObject({
      transport: 'car',
      modelId: 'sofa',
      materialOverrides: { upholstery: 'linen' },
    });
  });

  it('devolve erros legíveis para entrada desconhecida ou inválida', () => {
    expect(importApartmentJson('{nada')).toMatchObject({ ok: false });
    expect(importApartmentJson(42).ok).toBe(false);
    expect(importApartmentJson({ foo: 1 })).toMatchObject({ ok: false });
    const bad = importApartmentJson({
      name: 'X',
      rooms: [{ id: 'a', name: 'A', kind: 'garagem', x: 0, y: 0, width: -1, depth: 2 }],
    });
    expect(bad.ok).toBe(false);
    if (bad.ok) return;
    expect(bad.errors.some((e) => e.startsWith('rooms[0].kind:'))).toBe(true);
    expect(bad.errors.some((e) => e.startsWith('rooms[0].width:'))).toBe(true);
  });

  it('valida ApartmentPlan: ids repetidos e cômodo inexistente', () => {
    const plan = syntheticPlan();
    const f = plan.furniture[0]!;
    const r = parseApartmentPlan({
      ...plan,
      furniture: [f, { ...f }, { ...f, id: 'novo', roomId: 'nenhum' }],
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors).toContain('furniture[1].id: id de móvel repetido: ' + f.id);
    expect(r.errors).toContain('furniture[2].roomId: cômodo inexistente: nenhum');
  });

  it('preserva alturas e normaliza a origem antiga ao reimportar um plano com móveis', () => {
    const plan = syntheticPlan();
    const rooms = plan.rooms.map((room) => ({ ...room, wallHeight: 2.4, ceilingHeight: null }));
    expect(
      importApartmentJson(JSON.stringify({ ...plan, rooms, source: 'template-high' })),
    ).toEqual({ ok: true, warnings: [], plan: { ...plan, rooms, source: 'appinterface-json' } });
  });
});
