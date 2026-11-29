import type UsageTranslation from './base';

const pt: UsageTranslation = {
  title: 'Na nuvem (mudança atual)',
  loading: 'Somando fotos e áudios…',
  error: 'Não foi possível calcular o uso na nuvem.',
  photos: (count, megabytes) => `Fotos: ${count} · ${megabytes} MB`,
  audios: (count, megabytes) => `Áudios: ${count} · ${megabytes} MB`,
  total: (megabytes) => `Total: ${megabytes} MB`,
  estimatedNote: (count) =>
    `≈ Estimado: ${count} ${count === 1 ? 'foto antiga não tem' : 'fotos antigas não têm'} tamanho registrado e ${count === 1 ? 'entra' : 'entram'} pela média das demais.`,
  notCountedNote: (count) =>
    `${count} ${count === 1 ? 'foto antiga sem' : 'fotos antigas sem'} tamanho registrado não ${count === 1 ? 'entra' : 'entram'} na soma.`,
};

export default pt;
