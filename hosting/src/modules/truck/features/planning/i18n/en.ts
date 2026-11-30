import type PlanningTranslation from './base';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

const en: PlanningTranslation = {
  title: 'Truck',
  sourcesSummary: (boxes, measured, furniture) =>
    `${plural(boxes, 'box', 'boxes')} (${measured} measured) · ${plural(furniture, 'furniture item', 'furniture items')}`,
  loading: 'Loading boxes and furniture…',
  loadError: 'Could not load the load data.',
  saveError: 'Could not save the truck plan.',
  computeError: 'Could not calculate the load.',
  calculate: 'Calculate load',
  calculating: 'Calculating…',
  empty: {
    title: 'Nothing to load yet',
    description:
      'The load is built from the boxes of the move and the apartment furniture marked to go in the truck.',
    toBoxes: 'Go to boxes',
    toApartment: 'Go to apartment',
    noMeasuredBoxes: (boxes, size) =>
      boxes === 1
        ? `The box has no dimensions: it uses the default size (${size}).`
        : `None of the ${boxes} boxes has dimensions: all use the default size (${size}).`,
    noBoxes: 'No boxes yet: the load has only furniture.',
    noApartmentPlan: 'No apartment plan: furniture is not in the load yet.',
    noFurnitureInTruck: 'No apartment furniture is marked to go in the truck.',
  },
  truck: {
    title: 'Truck size',
    presets: { small: 'Small', medium: 'Medium (3/4)', large: 'Large', custom: 'Manual' },
    length: 'Length (m)',
    width: 'Width (m)',
    height: 'Height (m)',
    invalid: 'Enter positive sizes in meters.',
    summary: (size, volume) => `Cargo box ${size} · ${volume} m³`,
  },
  car: {
    title: 'Car',
    hint: 'Items kept separate from the truck load. This area does not represent vehicle capacity.',
    stats: (count, volume) => `${count} ${count === 1 ? 'item' : 'items'} · ${volume} m³`,
  },
  defaultBox: {
    title: 'Boxes without dimensions',
    description: 'Size used for boxes that have no dimensions yet.',
    width: 'Width (cm)',
    height: 'Height (cm)',
    depth: 'Depth (cm)',
    invalid: 'Enter positive sizes in centimeters.',
  },
  result: {
    title: 'Load',
    notCalculated: 'Tap “Calculate load” to see where each item goes in the truck.',
    stale: 'Boxes, furniture or the truck changed since the last calculation. Calculate again.',
    computedAt: (date) => `Calculated on ${date}`,
    occupancy: (percent) => `Occupancy ${percent}`,
    volume: (placed, total) => `${placed} of ${total} m³`,
    weight: (kg) => `≈ ${kg} kg`,
    placed: (placed, total) => `${placed} of ${total} items loaded`,
    usedLength: (meters) => `${meters} m used from the cab`,
    sceneLabel: '3D view of the load in the truck',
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
    description: 'Order in which items go into the truck (the first one sits against the cab).',
    row: (kind, size, kg) => `${kind} · ${size} · ≈ ${kg} kg`,
    selectedBadge: 'Selected',
  },
  unplaced: {
    title: 'Did not fit',
    warning: (count) =>
      `${plural(count, 'item did', 'items did')} not fit in the truck. Use a bigger truck or make another trip.`,
    badge: 'Out',
  },
  kinds: { box: 'Box', furniture: 'Furniture', appliance: 'Appliance' },
};

export default en;
