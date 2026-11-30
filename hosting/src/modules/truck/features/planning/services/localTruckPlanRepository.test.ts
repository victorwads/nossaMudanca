import { expect, it } from 'vitest';
import { DEFAULT_TRUCK_CONFIG, TRUCK_PRESETS } from '../models/truckPlan';
import { createLocalTruckPlanRepository, LOCAL_KEYS } from './localTruckPlanRepository';

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
};

it('lê caixas e planta locais e salva/relê o plano do caminhão', async () => {
  const storage = memory();
  const repository = createLocalTruckPlanRepository(storage, () => '2026-01-01T00:00:00Z');
  expect(await repository.loadSources()).toEqual({ boxes: [], carBoxes: [], furniture: null });
  expect(await repository.loadPlan()).toBeNull();
  storage.setItem(
    LOCAL_KEYS.boxes,
    JSON.stringify({
      boxes: [
        { code: 'CX-001', name: 'Panelas', category: 'Cozinha' },
        { code: 'CR-001' },
        { code: 'CR-002', parentBoxCode: 'CX-001' },
        { code: 'CX-002', parentBoxCode: 'CX-001' },
        { code: 'CI-001' },
      ],
    }),
  );
  storage.setItem(LOCAL_KEYS.apartment, JSON.stringify({ rooms: [], furniture: [] }));
  expect(await repository.loadSources()).toEqual({
    boxes: [{ code: 'CX-001', name: 'Panelas (CX-001)', category: 'Cozinha', dimensions: null }],
    carBoxes: [{ code: 'CR-001', dimensions: null }],
    furniture: [],
  });
  const config = { ...DEFAULT_TRUCK_CONFIG, preset: 'large' as const, truck: TRUCK_PRESETS.large };
  await repository.savePlan({ config, load: null });
  expect(await repository.loadPlan()).toEqual({ config, load: null });
  expect(JSON.parse(storage.getItem(LOCAL_KEYS.truck)!)).toMatchObject({
    version: 1,
    truck: TRUCK_PRESETS.large,
  });
});
