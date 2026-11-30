import { deepEqual, ok } from 'node:assert/strict';
import { it } from 'node:test';
import { importAppInterfaceProject } from './privateProject.js';
import { furnitureFromCatalog, type FurnitureCatalogEntry } from './privateCatalog.js';

const rooms = [{ id: 'r', name: 'R', kind: 'living' as const, x: 0, y: 0, width: 5, depth: 5 }];

it('converts standalone private projects only inside the CLI', () => {
  const result = importAppInterfaceProject({
    name: 'Raw project', rooms, material: { name: 'Madeira' },
    furniturePoses: { unknown: { x: 2, z: 1, rotation: 0 } },
  });
  ok(result.ok);
  deepEqual(result.plan.rooms, rooms);
  deepEqual(result.plan.furniture, []);
  deepEqual(result.plan.material, { name: 'Madeira' });
  deepEqual(result.warnings, ['Pose ignorada: móvel desconhecido unknown.']);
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
  const [rack, som, ...rest] = furnitureFromCatalog(rooms, catalog, {
    'r:rack': { x: 3, z: 2, rotation: 90, height: 0.5 },
  });
  deepEqual(rest, []);
  ok(rack);
  deepEqual([rack.x, rack.z, rack.rotation, rack.elevation, rack.roomId], [3, 1.9, 90, 0.5, 'r']);
  ok(som);
  deepEqual([som.x, som.z, som.elevation], [3, 1.5, 0.7]);
});
