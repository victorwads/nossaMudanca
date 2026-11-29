import type PackingTranslation from './base';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

const en: PackingTranslation = {
  list: {
    title: 'Packing',
    subtitle: (count) => (count === 0 ? 'No boxes yet' : plural(count, 'box', 'boxes')),
    newBox: '+ New box',
    creating: 'Creating…',
    search: 'Search',
    searchPlaceholder: 'Code, category or item',
    loading: 'Loading boxes…',
    emptyTitle: 'No boxes yet',
    emptyDescription: 'Create the first box with one tap. The code is generated automatically.',
    noResults: 'No boxes match this search.',
    itemsSummary: (units, kinds) =>
      units === 0
        ? 'Empty'
        : `${plural(units, 'unit', 'units')} · ${plural(kinds, 'item', 'items')}`,
    noCategory: 'No category',
    rowSubtitle: (category, summary) => `${category} · ${summary}`,
    labelsTitle: 'Labels',
    loadError: 'Could not load the boxes.',
    createError: 'Could not create the box.',
  },
  detail: {
    back: 'Boxes',
    loading: 'Loading box…',
    notFound: 'Box not found.',
    category: 'Category',
    categoryPlaceholder: 'E.g.: Kitchen, Books, Electronics',
    dimensionsTitle: 'Dimensions in cm (optional)',
    width: 'Width',
    height: 'Height',
    depth: 'Depth',
    saveDimensions: 'Save dimensions',
    clearDimensions: 'Clear',
    dimensionsSaved: (summary) => `Dimensions: ${summary}`,
    dimensionsSummary: (width, height, depth) => `${width} × ${height} × ${depth} cm`,
    dimensionsIncomplete: 'Fill in width, height and depth, or leave all empty.',
    dimensionsInvalid: 'Use numbers greater than zero.',
    itemsTitle: (units) => (units === 0 ? 'Items' : `Items (${plural(units, 'unit', 'units')})`),
    itemName: 'Item',
    itemNamePlaceholder: 'E.g.: HDMI cable',
    quantity: 'Qty',
    addItem: 'Add',
    itemNameRequired: 'Enter the item name.',
    quantityInvalid: 'Quantity must be a whole number greater than zero.',
    noItems: 'No items in this box yet.',
    decrease: (name) => `Decrease ${name}`,
    increase: (name) => `Increase ${name}`,
    removeItem: (name) => `Remove ${name}`,
    labelTitle: 'Label',
    deleteBox: 'Delete box',
    confirmDelete: (code) => `Delete box ${code} and all its items?`,
    saveError: 'Could not save. Please try again.',
    openItem: (name) => `Details and photos of ${name}`,
    itemPhotos: (count) => `📷 ${count}`,
    itemDescription: 'Item description (optional)',
    itemDescriptionPlaceholder: 'E.g.: color, brand, condition',
    close: 'Close',
  },
};

export default en;
