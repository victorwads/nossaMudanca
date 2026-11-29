import type PlanningTranslation from './base';

const decimal = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 1 });

const en: PlanningTranslation = {
  title: 'New apartment',
  loading: 'Loading the floor plan…',
  loadError: 'Could not load the floor plan.',
  saveError: 'Could not save the last change.',
  tabsLabel: 'Apartment view',
  tabs: { planta: '2D plan', '3d': '3D', moveis: 'Furniture' },
  exportJson: 'Export JSON',
  replacePlan: 'Replace plan',
  confirmReplace:
    'Delete the floor plan and furniture of this move to import another one? Export the JSON first if you want to keep it.',
  warningsSummary: (count) =>
    count === 1
      ? '1 piece of furniture has a position warning.'
      : `${count} pieces of furniture have position warnings.`,
  warnings: {
    outsidePlan: 'Outside the plan or crossing an external wall.',
    outsideRoom: 'Crosses the room boundary.',
    overlap: (other) => `Overlaps: ${other}`,
  },
  area: (squareMeters) => `${decimal(squareMeters)} m²`,
  dimensions: (width, depth, height) =>
    `${decimal(width)} × ${decimal(depth)} × ${decimal(height)} cm (W × D × H)`,
  setup: {
    subtitle: 'Start with the floor plan of the new apartment.',
    importTitle: 'Import JSON',
    importDescription:
      'Upload a file exported by this app or a project saved in Encaixe (appinterface).',
    importAction: 'Choose JSON file',
    working: 'Saving the floor plan…',
    templateTitle: 'Use HIGH template',
    templateDescription: 'Furnished 3-bedroom HIGH floor plan, to adjust later.',
    templateAction: 'Use HIGH template',
    importErrorsTitle: 'The file could not be imported:',
    storedInvalidTitle:
      'The floor plan saved in this move is incomplete. Import a JSON or use the template to replace it:',
  },
  importWarningsTitle: 'Imported with notes:',
  plan2d: {
    label: 'Apartment floor plan with furniture',
    rotate: 'Rotate 90°',
    hint: 'Drag a piece of furniture to move it; tap it and use the rotate button. Arrow keys and R work too.',
    edit: 'Edit furniture',
  },
  scene3d: {
    label: 'Apartment in 3D with furniture',
    loading: 'Loading 3D…',
    unavailable: 'This browser cannot display 3D.',
    hint: 'Drag to orbit; pinch or use the mouse wheel to zoom.',
  },
  furniture: {
    title: (count) => (count === 1 ? '1 piece of furniture' : `${count} pieces of furniture`),
    listLabel: (room) => `Furniture in ${room}`,
    add: 'Add furniture',
    empty: 'No furniture yet.',
    noRoom: 'No room',
    goesInTruck: 'Goes in the truck',
    warningLine: (warning) => `⚠️ ${warning}`,
    editTitle: 'Edit furniture',
    newTitle: 'New furniture',
    close: 'Close',
    name: 'Name',
    namePlaceholder: 'E.g.: Sofa',
    width: 'Width (cm)',
    depth: 'Depth (cm)',
    height: 'Height (cm)',
    room: 'Room',
    noRoomOption: 'No room',
    goesInTruckLabel: 'Goes in the truck',
    goesInTruckDescription: 'Included in the truck load planning.',
    save: 'Save',
    remove: 'Remove furniture',
    confirmRemove: (name) => `Remove “${name}” from the plan?`,
    nameRequired: 'Enter the furniture name.',
    dimensionsInvalid: 'Enter width, depth and height in cm (greater than zero).',
  },
};

export default en;
