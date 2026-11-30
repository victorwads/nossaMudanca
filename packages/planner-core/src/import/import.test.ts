import { describe, expect, it } from 'vitest';
import { apartmentPlanSchema } from '../schemas.js';
import { syntheticPlan } from '../test/planFixture.js';
import { furnitureFromCatalog, type FurnitureCatalogEntry } from './catalog.js';
import { importApartmentJson, importAppInterfaceProject, parseApartmentPlan } from './importers.js';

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

  it('converte apenas a geometria de um projeto bruto sem catálogo', () => {
    const { rooms } = syntheticPlan();
    const result = importAppInterfaceProject({
      name: 'Raw project',
      rooms,
      material: { name: 'Madeira' },
      furniturePoses: { unknown: { x: 2, z: 1, rotation: 0 } },
    });
    expect(result).toMatchObject({
      ok: true,
      plan: { rooms, furniture: [], source: 'appinterface-json', material: { name: 'Madeira' } },
    });
    expect(result.ok && result.warnings).toEqual(['Pose ignorada: móvel desconhecido unknown.']);
  });

  it('aplica pose salva (x, z, rotação, altura) e acessório ancorado segue o móvel', () => {
    const catalog: FurnitureCatalogEntry[] = [
      {
        id: 'r:rack',
        name: 'Rack',
        kind: 'furniture',
        roomId: 'r',
        source: 't',
        pivotX: 1,
        pivotZ: 1,
        offsetX: 0.1,
        offsetZ: 0,
        w: 1,
        d: 0.4,
        h: 0.6,
        elevation: 0,
        goesInTruck: true,
      },
      {
        id: 'r:som',
        name: 'Som',
        kind: 'electronics',
        roomId: 'r',
        source: 't',
        pivotX: 1.5,
        pivotZ: 1,
        offsetX: 0,
        offsetZ: 0,
        w: 0.2,
        d: 0.2,
        h: 0.1,
        elevation: 0.2,
        goesInTruck: false,
        anchorId: 'r:rack',
      },
      {
        id: 'x:outro',
        name: 'Outro',
        kind: 'other',
        roomId: 'x',
        source: 't',
        pivotX: 0,
        pivotZ: 0,
        offsetX: 0,
        offsetZ: 0,
        w: 1,
        d: 1,
        h: 1,
        elevation: 0,
        goesInTruck: true,
      },
    ];
    const rooms = [{ id: 'r', name: 'R', kind: 'living' as const, x: 0, y: 0, width: 5, depth: 5 }];
    const [rack, som, ...rest] = furnitureFromCatalog(rooms, catalog, {
      'r:rack': { x: 3, z: 2, rotation: 90, height: 0.5 },
    });
    expect(rest).toEqual([]);
    expect(rack).toMatchObject({ x: 3, z: 1.9, rotation: 90, elevation: 0.5, roomId: 'r' });
    expect(som!.x).toBeCloseTo(3);
    expect(som!.z).toBeCloseTo(1.5);
    expect(som!.elevation).toBeCloseTo(0.7);
  });

  it('devolve erros legíveis para entrada desconhecida ou inválida', () => {
    expect(importApartmentJson('{nada')).toMatchObject({ ok: false });
    expect(importApartmentJson(42)).toEqual({
      ok: false,
      errors: ['(raiz): esperado um objeto JSON com rooms'],
    });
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
