import { apartmentPlanSchema } from '../schemas.js';

export function syntheticPlan() {
  const base = { roomId: 'room', x: 1, z: 1, rotation: 0, w: 1, d: 0.5, h: 1 };
  return apartmentPlanSchema.parse({
    version: 1,
    name: 'Synthetic plan',
    source: 'manual',
    rooms: [{ id: 'room', name: 'Room', kind: 'living', x: 0, y: 0, width: 4, depth: 4 }],
    furniture: [
      { ...base, id: 'rack', name: 'Rack', kind: 'furniture', transport: 'truck' },
      {
        ...base,
        id: 'fridge',
        name: 'Geladeira',
        kind: 'appliance',
        transport: 'truck',
        h: 1.8,
        weightKg: 110,
      },
      {
        ...base,
        id: 'washer',
        name: 'Máquina de lavar',
        kind: 'appliance',
        transport: 'truck',
        h: 0.85,
      },
      { ...base, id: 'micro', name: 'Micro-ondas', kind: 'appliance', transport: 'truck', h: 0.3 },
      { ...base, id: 'tv', name: 'TV', kind: 'electronics', transport: 'car' },
      { ...base, id: 'couch', name: 'Sofá', kind: 'furniture', transport: 'truck' },
    ],
  });
}
