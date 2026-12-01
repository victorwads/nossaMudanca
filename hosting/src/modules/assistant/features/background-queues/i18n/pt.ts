import type QueuePopoverTranslation from './base';

const pt: QueuePopoverTranslation = {
  settingsLabel: (queue) => `Abrir configurações de ${queue}`,
  loading: 'Carregando a lista…',
  empty: 'Nada pendente agora.',
  more: (count) => `e mais ${count}`,
  boxPhoto: (code) => `Foto da caixa ${code}`,
  itemPhoto: (code) => `Foto de item na caixa ${code}`,
  boxPhotoKind: 'Caixa',
  itemPhotoKind: 'Item',
  audioTitle: (number) => `Áudio ${number}`,
  play: (code) => `Tocar áudio de ${code}`,
  pause: (code) => `Pausar áudio de ${code}`,
  audioError: 'Não foi possível tocar este áudio',
};

export default pt;
