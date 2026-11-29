import { DEFAULT_TRUCK } from '@nossa-mudanca/planner-core';

/** Tamanhos prontos do baú (m), iguais aos do app (hosting/modules/truck). */
export const TRUCK_PRESET_IDS = ['small', 'medium', 'large', 'custom'] as const;
export type TruckPresetId = (typeof TRUCK_PRESET_IDS)[number];

export interface TruckSize {
  length: number;
  width: number;
  height: number;
}

export const TRUCK_PRESETS: Record<Exclude<TruckPresetId, 'custom'>, TruckSize> = {
  small: { length: 3, width: 1.8, height: 1.9 },
  medium: DEFAULT_TRUCK,
  large: { length: 6.5, width: 2.45, height: 2.6 },
};

export function truckPresetOf(truck: TruckSize): TruckPresetId {
  const same = (a: TruckSize, b: TruckSize) =>
    Math.abs(a.length - b.length) < 1e-6 && Math.abs(a.width - b.width) < 1e-6 && Math.abs(a.height - b.height) < 1e-6;
  for (const id of ['small', 'medium', 'large'] as const) if (same(TRUCK_PRESETS[id], truck)) return id;
  return 'custom';
}
