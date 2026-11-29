import type UsageTranslation from './base';

const en: UsageTranslation = {
  title: 'In the cloud (current move)',
  loading: 'Adding up photos and audio…',
  error: 'Could not calculate the cloud usage.',
  photos: (count, megabytes) => `Photos: ${count} · ${megabytes} MB`,
  audios: (count, megabytes) => `Audio: ${count} · ${megabytes} MB`,
  total: (megabytes) => `Total: ${megabytes} MB`,
  estimatedNote: (count) =>
    `≈ Estimated: ${count} older ${count === 1 ? 'photo has' : 'photos have'} no recorded size and ${count === 1 ? 'is' : 'are'} counted by the average of the others.`,
  notCountedNote: (count) =>
    `${count} older ${count === 1 ? 'photo' : 'photos'} without a recorded size ${count === 1 ? 'is' : 'are'} not included.`,
};

export default en;
