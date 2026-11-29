import type PhotosTranslation from './base';

const en: PhotosTranslation = {
  boxTitle: (count) => (count === 0 ? 'Box photos' : `Box photos (${count})`),
  itemTitle: (count) => (count === 0 ? 'Item photos' : `Item photos (${count})`),
  add: '📷 Add photo (camera)',
  addFromGallery: '🖼️ Choose from gallery',
  boxHint:
    'Photos of the whole box (outside, inside). Each item has its own photos in the item details.',
  uploading: 'Uploading photo…',
  loading: 'Loading photos…',
  pendingListLabel: 'Photos waiting to upload',
  uploadError: 'Could not upload the photo.',
  loadError: 'Could not load the photos.',
  empty: 'No photos yet.',
  photoAlt: (index) => `Photo ${index}`,
  pendingDescription: 'No description (pending)',
  sheetTitle: 'Photo',
  description: 'Description (optional)',
  descriptionPlaceholder: 'What is in the photo?',
  extractedText: 'Text in the photo (read by AI)',
  listLabel: 'Photos',
  openPhoto: (index) => `Open photo ${index} to edit the description`,
  descriptionLabel: 'Description',
  extractedTextLabel: 'Text in the photo',
  pending: 'pending',
  noText: 'No text in the photo.',
  byAi: 'AI',
  byYou: 'you',
  saveDescription: 'Save description',
  saved: 'Description saved.',
  saveError: 'Could not save.',
  remove: 'Delete photo',
  confirmRemove: 'Delete this photo?',
  close: 'Close',
  localUnavailable: 'Photos require signing in (unavailable in local mode).',
};

export default en;
