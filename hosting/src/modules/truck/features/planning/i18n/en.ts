import type PlanningTranslation from './base';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

const en: PlanningTranslation = {
  title: 'Transport',
  tabs: { '3d': '3D', configuration: 'Configuration', cargo: 'Cargo' },
  dismiss: 'Dismiss notices',
  truckUnit: 'meters',
  boxUnit: 'centimeters',
  excluded: 'Not transported',
  summary: 'Load summary',
  noTruck: 'No items assigned to the cargo vehicle.',
  noFit: 'No items loaded.',
  loading: 'Loading boxes and furniture…',
  loadError: 'Could not load the load data.',
  saveError: 'Could not save the transport plan.',
  computeError: 'Could not calculate the load.',
  calculate: 'Calculate load',
  calculating: 'Calculating…',
  empty: {
    title: 'Nothing to load yet',
    description:
      'The load is built from the boxes of the move and the furniture from the new home plan marked to go in the cargo vehicle.',
    toBoxes: 'Go to boxes',
    toApartment: 'Go to new home',
    noMeasuredBoxes: (boxes, size) =>
      `${plural(boxes, 'box uses', 'boxes use')} the default dimensions (${size}).`,
    noBoxes: 'No boxes yet: the load has only furniture.',
    noApartmentPlan: 'No new home plan: furniture is not in the load yet.',
    noFurnitureInTruck: 'No furniture in the new home plan is marked to go in the cargo vehicle.',
  },
  truck: {
    title: 'Cargo vehicle dimensions',
    length: 'Length',
    width: 'Width',
    height: 'Height',
    invalid: 'Enter positive sizes in meters.',
  },
  car: {
    title: 'Car',
    hint: 'Items kept separate from the main load. This area does not represent vehicle capacity.',
    stats: (count, volume) => `${count} ${count === 1 ? 'item' : 'items'} · ${volume} m³`,
  },
  defaultBox: {
    title: 'Boxes without dimensions',
    width: 'Width',
    height: 'Height',
    depth: 'Depth',
    invalid: 'Enter positive sizes in centimeters.',
  },
  result: {
    title: 'Load',
    notCalculated: 'Tap “Calculate load” to see where each item goes in the cargo vehicle.',
    stale:
      'Boxes, furniture or the cargo vehicle changed since the last calculation. Calculate again.',
    computedAt: (date) => `Calculated on ${date}`,
    weightValue: (kg) => `≈ ${kg} kg`,
    occupancy: 'Occupancy',
    volume: 'Volume',
    weight: 'Est. weight',
    placed: 'Items',
    sceneLabel: '3D view of the load in the cargo vehicle',
    sceneLoading: 'Loading 3D…',
    sceneUnavailable: '3D view unavailable in this browser.',
    sceneHint: 'Drag to rotate the view. Tap an item (or the list) to see its details.',
  },
  selected: {
    title: 'Selected item',
    clear: 'Clear selection',
    order: (order) => `Loaded #${order}`,
    size: (size) => `Size ${size}`,
    position: (fromCab, fromLeft, fromFloor) =>
      `${fromCab} m from the cab, ${fromLeft} m from the left side, ${fromFloor} m above the floor`,
    weight: (kg) => `Weight ≈ ${kg} kg`,
  },
  order: {
    title: 'Loading order',
    description:
      'Order in which items go into the cargo vehicle (the first one sits against the cab).',
    row: (kind, size, kg) => `${kind} · ${size} · ≈ ${kg} kg`,
    selectedBadge: 'Selected',
  },
  unplaced: {
    title: 'Did not fit',
    warning: (count) =>
      `${plural(count, 'item did', 'items did')} not fit in the cargo vehicle. Use a larger vehicle or make another trip.`,
    badge: 'Out',
  },
  kinds: { box: 'Box', furniture: 'Furniture', appliance: 'Appliance' },
};

export default en;
