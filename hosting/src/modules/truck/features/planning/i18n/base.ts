import type { Translation } from '@wads.dev/i18n-ts';

export default interface PlanningTranslation extends Translation {
  title: string;
  sourcesSummary: (boxes: number, measured: number, furniture: number) => string;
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
    presets: { small: string; medium: string; large: string; custom: string };
    length: string;
    width: string;
    height: string;
    invalid: string;
    summary: (size: string, volume: string) => string;
  };
  car: { title: string; hint: string; stats: (count: number, volume: string) => string };
  defaultBox: {
    title: string;
    description: string;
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
    occupancy: (percent: string) => string;
    volume: (placed: string, total: string) => string;
    weight: (kg: string) => string;
    placed: (placed: number, total: number) => string;
    usedLength: (meters: string) => string;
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
