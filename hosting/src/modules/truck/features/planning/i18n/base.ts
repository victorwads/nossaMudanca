import type { Translation } from '@wads.dev/i18n-ts';

export default interface PlanningTranslation extends Translation {
  title: string;
  tabs: { '3d': string; configuration: string; cargo: string };
  dismiss: string;
  truckUnit: string;
  boxUnit: string;
  excluded: string;
  summary: string;
  noTruck: string;
  noFit: string;
  loading: string;
  loadError: string;
  saveError: string;
  computeError: string;
  calculate: string;
  calculating: string;
  empty: {
    title: string;
    description: string;
    toBoxes: string;
    toApartment: string;
    noMeasuredBoxes: (boxes: number, size: string) => string;
    noBoxes: string;
    noApartmentPlan: string;
    noFurnitureInTruck: string;
  };
  truck: {
    title: string;
    length: string;
    width: string;
    height: string;
    invalid: string;
  };
  car: { title: string; hint: string; stats: (count: number, volume: string) => string };
  defaultBox: {
    title: string;
    width: string;
    height: string;
    depth: string;
    invalid: string;
  };
  result: {
    title: string;
    notCalculated: string;
    stale: string;
    computedAt: (date: string) => string;
    weightValue: (kg: string) => string;
    occupancy: string;
    volume: string;
    weight: string;
    placed: string;
    sceneLabel: string;
    sceneLoading: string;
    sceneUnavailable: string;
    sceneHint: string;
  };
  selected: {
    title: string;
    clear: string;
    order: (order: number) => string;
    size: (size: string) => string;
    position: (fromCab: string, fromLeft: string, fromFloor: string) => string;
    weight: (kg: string) => string;
  };
  order: {
    title: string;
    description: string;
    row: (kind: string, size: string, kg: string) => string;
    selectedBadge: string;
  };
  unplaced: {
    title: string;
    warning: (count: number) => string;
    badge: string;
  };
  kinds: { box: string; furniture: string; appliance: string };
}
