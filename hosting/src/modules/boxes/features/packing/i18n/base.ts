import type { Translation } from '@wads.dev/i18n-ts';

export default interface PackingTranslation extends Translation {
  list: {
    title: string;
    subtitle: (count: number) => string;
    newBox: string;
    creating: string;
    search: string;
    searchPlaceholder: string;
    loading: string;
    emptyTitle: string;
    emptyDescription: string;
    noResults: string;
    itemsSummary: (units: number, kinds: number) => string;
    noCategory: string;
    rowSubtitle: (category: string, summary: string) => string;
    labelsTitle: string;
    loadError: string;
    createError: string;
  };
  detail: {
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
    confirmDelete: (code: string) => string;
    saveError: string;
    openItem: (name: string) => string;
    itemPhotos: (count: number) => string;
    itemDescription: string;
    itemDescriptionPlaceholder: string;
    close: string;
  };
}
