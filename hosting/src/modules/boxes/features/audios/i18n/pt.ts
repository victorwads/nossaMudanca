import type AudiosTranslation from './base';

const pt: AudiosTranslation = {
  boxTitle: (count) => (count === 0 ? 'Áudios da caixa' : `Áudios da caixa (${count})`),
  boxHint:
    'Grave um recado falando o que tem na caixa. A transcrição aparece aqui quando ficar pronta.',
  holdToRecord: 'Segure para gravar',
  holdHint: 'Segure o botão enquanto fala e solte para enviar.',
  starting: 'Abrindo o microfone…',
  level: 'Nível do microfone',
  tooShort:
    'Gravação muito curta (menos de meio segundo): descartada. Segure o botão enquanto fala.',
  uploading: 'Enviando áudio…',
  uploaded: 'Áudio enviado.',
  uploadError: 'Não foi possível enviar o áudio.',
  tooLarge: 'Áudio grande demais (máximo de 20 MB). Grave trechos menores.',
  permissionDenied:
    'Sem permissão para usar o microfone. Libere o microfone para este site nas configurações do navegador e tente de novo.',
  unsupported: 'Este navegador não consegue gravar áudio.',
  noMicrophone: 'Nenhum microfone disponível.',
  loading: 'Carregando áudios…',
  loadError: 'Não foi possível carregar os áudios.',
  empty: 'Nenhum áudio ainda.',
  listLabel: 'Áudios gravados',
  clipTitle: (date) => date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }),
  clipMeta: (duration, author) => `${duration} · por ${author}`,
  player: (date) => `Áudio de ${date.toLocaleString('pt-BR')}`,
  pendingTranscript: 'Transcrição pendente',
  aiTranscript: 'Transcrito pela IA',
  unknownAuthor: 'membro da mudança',
  you: 'você',
  remove: 'Remover',
  confirmRemove: 'Remover este áudio?',
  removeError: 'Não foi possível remover o áudio.',
  localUnavailable: 'Áudios exigem login (indisponível no modo local).',
};

export default pt;
