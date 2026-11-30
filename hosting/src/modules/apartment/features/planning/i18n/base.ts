import type { Translation } from '@wads.dev/i18n-ts';

export default interface PlanningTranslation extends Translation {
  title: string;
  loading: string;
  loadError: string;
  saveError: string;
  tabsLabel: string;
  tabs: { planta: string; '3d': string; moveis: string; catalogo: string };
  exportJson: string;
  replacePlan: string;
  confirmReplace: string;
  warningsSummary: (count: number) => string;
  warnings: {
    outsidePlan: string;
    outsideRoom: string;
    overlap: (other: string) => string;
  };
  area: (squareMeters: number) => string;
  dimensions: (width: number, depth: number, height: number) => string;
  setup: {
    subtitle: string;
    importTitle: string;
    importDescription: string;
    importAction: string;
    working: string;
    templateTitle: string;
    templateDescription: string;
    templateAction: string;
    importErrorsTitle: string;
    storedInvalidTitle: string;
  };
  importWarningsTitle: string;
  plan2d: {
    label: string;
    rotate: string;
    hint: string;
    edit: string;
  };
  scene3d: {
    label: string;
    loading: string;
    unavailable: string;
    hint: string;
  };
  catalog: {
    title: string;
    loading: string;
    error: string;
    empty: string;
    filter: string;
    types: { models: string; materials: string };
    categories: Record<'glass' | 'wood' | 'fabric' | 'metal' | 'other', string>;
    model: string;
    noModel: string;
    material: string;
    defaultMaterial: string;
    apply: string;
    target: string;
    noTarget: string;
    applied: string;
    all: string;
    slot: (name: string) => string;
  };
  furniture: {
    title: (count: number) => string;
    listLabel: (room: string) => string;
    searchLabel: string;
    searchExample: string;
    searchEmpty: string;
    semanticTitle: string;
    semanticSearching: string;
    add: string;
    empty: string;
    noRoom: string;
    transports: Record<'none' | 'truck' | 'car', string>;
    warningLine: (warning: string) => string;
    editTitle: string;
    newTitle: string;
    close: string;
    name: string;
    namePlaceholder: string;
    width: string;
    depth: string;
    height: string;
    room: string;
    noRoomOption: string;
    transport: string;
    preview: string;
    save: string;
    remove: string;
    confirmRemove: (name: string) => string;
    nameRequired: string;
    dimensionsInvalid: string;
  };
}
