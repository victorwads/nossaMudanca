import type { Translation } from '@wads.dev/i18n-ts';

export default interface PackingTranslation extends Translation {
  marks: {
    closed: string;
    labeled: string;
    aiPending: string;
    mediaPending: string;
    mediaProcessed: string;
    empty: string;
    emptyCaption: string;
    fragile: (note: string) => string;
    /** Caixa que vai no carro (CR). */
    car: string;
    /** Caixa interna (CI ou dentro de outra). */
    internal: string;
  };
  /** Caixa dentro de caixa. */
  nesting: {
    inside: (code: string) => string;
    insideRemoved: (code: string) => string;
    field: string;
    none: string;
    option: (code: string, name: string) => string;
    removedOption: (code: string) => string;
    self: string;
    cycle: (code: string) => string;
    childrenTitle: string;
  };
  list: {
    selectBox: string;
    selectBoxHint: string;
    title: string;
    subtitle: (count: number) => string;
    newBox: string;
    creating: string;
    search: string;
    searchPlaceholder: string;
    loading: string;
    emptyTitle: string;
    emptyDescription: string;
    clearSearch: string;
    noResults: string;
    itemsSummary: (units: number, kinds: number) => string;
    noCategory: string;
    rowSubtitle: (category: string, summary: string) => string;
    filtersLabel: string;
    filterGroups: Record<
      'owner' | 'status' | 'content' | 'label',
      { title: string; states: Record<string, string> }
    >;
    filterAria: (group: string, state: string) => string;
    filterOff: string;
    noFiltered: string;
    clearFilters: string;
    noMine: string;
    printBatch: string;
    semanticTitle: string;
    semanticSearching: string;
    semanticLoadingModel: string;
    semanticEmpty: string;
    semanticError: string;
    semanticBox: string;
    semanticItem: (name: string) => string;
    semanticPhoto: string;
    semanticAudio: string;
    loadError: string;
    createError: string;
    /** Opção secundária para criar caixa de carro/interna. */
    newBoxOther: string;
    newBoxCar: string;
    newBoxInternal: string;
    cancelOther: string;
  };
  /** Tela de impressão de etiquetas em lote (/boxes/labels). */
  batchLabels: {
    labelSaveError: string;
    title: string;
    subtitle: (count: number) => string;
    back: string;
    loading: string;
    loadError: string;
    /** Atalho: só as etiquetas FRÁGIL das caixas frágeis (cópias 0, FRÁGIL 2). */
    onlyFragile: (count: number) => string;
    onlyFragileSubtitle: (count: number) => string;
    allBoxes: string;
  };
  detail: {
    mediaReset: {
      panelTitle: string;
      sectionTitle: string;
      hint: string;
      label: string;
      title: (code: string) => string;
      description: string;
      countsLabel: string;
      preserved: string;
      confirm: string;
      close: string;
      descriptions: string;
      extracted: string;
      transcripts: string;
      count: (value: number) => string;
      cancel: string;
      working: string;
      success: (count: number) => string;
      changed: (count: number) => string;
      failed: (count: number) => string;
    };
    back: string;
    loading: string;
    notFound: string;
    category: string;
    categoryPlaceholder: string;
    dimensionsTitle: string;
    width: string;
    height: string;
    depth: string;
    saveDimensions: string;
    clearDimensions: string;
    dimensionsSaved: (summary: string) => string;
    dimensionsSummary: (width: number, height: number, depth: number) => string;
    dimensionsIncomplete: string;
    dimensionsInvalid: string;
    itemsTitle: (units: number) => string;
    itemName: string;
    itemNamePlaceholder: string;
    quantity: string;
    addItem: string;
    itemNameRequired: string;
    quantityInvalid: string;
    noItems: string;
    decrease: (name: string) => string;
    increase: (name: string) => string;
    removeItem: (name: string) => string;
    labelTitle: string;
    deleteBox: string;
    closedOn: string;
    closeAction: string;
    reopenAction: string;
    closedShort: string;
    labeledOn: string;
    labeledShort: string;
    clearLabelAction: string;
    markLabelAction: string;
    closedOff: string;
    closedSince: (date: Date) => string;
    confirmDelete: (code: string) => string;
    saveError: string;
    itemPhotos: (count: number) => string;
    itemNoPhotos: string;
    itemsHint: string;
    tabsLabel: string;
    tabs: { itens: string; fotos: string; audios: string; detalhes: string; etiqueta: string };
    destinationTitle: string;
    destinationLabel: string;
    destinationDefault: (room?: string) => string;
    destinationLoading: string;
    destinationNoPlan: string;
    destinationError: string;
    generalTitle: string;
    name: string;
    namePlaceholder: string;
    summaryCode: (code: string) => string;
    summaryContents: (units: number, kinds: number, photos: number) => string;
    summaryUpdated: (date: Date) => string;
    contributorsTitle: string;
    noContributors: string;
    unknownMember: string;
    /** Caixa frágil (docs/data-model.md, "Caixa frágil"). */
    fragile: {
      toggle: string;
      description: string;
      noteLabel: string;
      notePlaceholder: string;
      suggestionsLabel: string;
      suggestions: Record<'glass' | 'dishes' | 'electronics', string>;
    };
    /** Transporte e troca de código (docs/data-model.md, "Prefixos e troca de código"). */
    code: {
      title: string;
      transport: string;
      transportTruck: string;
      transportCar: string;
      change: string;
      prefixLabel: string;
      prefixes: Record<'CX' | 'CR' | 'CI', string>;
      preview: (code: string) => string;
      previewLoading: string;
      confirm: (code: string) => string;
      cancel: string;
      changing: string;
      changed: (from: string, to: string) => string;
      changeError: string;
      suggestInternal: string;
      suggestCar: string;
      suggestAction: (prefix: string) => string;
    };
  };
  item: {
    back: string;
    notFound: string;
    dataTitle: string;
    name: string;
    nameRequired: string;
    quantity: string;
    decrease: string;
    increase: string;
    description: string;
    descriptionPlaceholder: string;
    remove: string;
    confirmRemove: (name: string) => string;
  };
}
