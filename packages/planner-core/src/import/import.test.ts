import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APPINTERFACE_HIGH_PROJECT } from '../data/appinterfaceHigh.js';
import { apartmentPlanSchema } from '../schemas.js';
import { createTemplate, createTemplateHigh } from '../templates.js';
import { furnitureFromCatalog, type FurnitureCatalogEntry } from './catalog.js';
import { importApartmentJson, importAppInterfaceProject, parseApartmentPlan } from './importers.js';

const SAMPLE = new URL('../../../../docs/samples/apartamento-high.json', import.meta.url);

describe('importação', () => {
  it('migra transporte legado na leitura e preserva a aparência', () => {
    const plan = createTemplateHigh();
    const sample = plan.furniture[0]!;
    const parsed = apartmentPlanSchema.parse({ ...plan, furniture: [
      { ...sample, transport: undefined, goesInTruck: true },
      { ...sample, id: 'second', transport: 'car', goesInTruck: true, modelId: 'sofa', materialOverrides: { upholstery: 'linen' } },
    ] });
    expect(parsed.furniture[0]).toMatchObject({ transport: 'truck' });
    expect(parsed.furniture[0]).not.toHaveProperty('goesInTruck');
    expect(parsed.furniture[1]).toMatchObject({ transport: 'car', modelId: 'sofa', materialOverrides: { upholstery: 'linen' } });
  });

  it('converte o projeto do appinterface com poses e material', () => {
    const r = importAppInterfaceProject(APPINTERFACE_HIGH_PROJECT);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.plan.source).toBe('appinterface-json');
    expect(r.plan.rooms).toHaveLength(9);
    expect(r.plan.furniture.length).toBeGreaterThan(70);
    expect(r.plan.material?.name).toBe('Carvalho natural');
    // Pessoas ilustrativas não são móveis: a pose delas vira aviso, não erro.
    expect(r.warnings.some((w) => w.includes('pessoa-1'))).toBe(true);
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
    const plan = createTemplateHigh();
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

  it('template-high é determinístico, válido e independente entre chamadas', () => {
    const a = createTemplate('template-high'),
      b = createTemplateHigh();
    expect(a).toEqual(b);
    a.furniture.pop();
    expect(b.furniture.length).toBe(a.furniture.length + 1);
    expect(b.source).toBe('template-high');
    expect(apartmentPlanSchema.safeParse(b).success).toBe(true);
    // ApartmentPlan reimportado volta igual (JSON de ida e volta).
    const again = importApartmentJson(JSON.stringify(b));
    expect(again.ok && again.plan).toEqual(b);
  });

  it('docs/samples/apartamento-high.json é válido e igual ao template (rode pnpm sample)', () => {
    const sample: unknown = JSON.parse(readFileSync(SAMPLE, 'utf8'));
    const r = importApartmentJson(sample);
    expect(r.ok ? [] : r.errors).toEqual([]);
    expect(sample).toEqual(createTemplateHigh());
  });
});
