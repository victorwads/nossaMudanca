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
  tooLarge: 'Áudio grande demais (máximo de 100 MB). Grave trechos menores.',
  permissionDenied:
    'Sem permissão para usar o microfone. Libere o microfone para este site nas configurações do navegador e tente de novo.',
  unsupported: 'Este navegador não consegue gravar áudio.',
  noMicrophone: 'Nenhum microfone encontrado. Conecte um microfone e tente de novo.',
  micBusy: 'O microfone está em uso por outro app ou aba. Feche-o e tente de novo.',
  micTimeout:
    'O microfone não respondeu em 8 segundos. Veja se o navegador está pedindo permissão (ícone na barra de endereço) e tente de novo.',
  micReady: 'Microfone pronto. Segure o botão enquanto fala.',
  retry: 'Tentar de novo',
  loading: 'Carregando áudios…',
  loadError: 'Não foi possível carregar os áudios.',
  empty: 'Nenhum áudio ainda.',
  listLabel: 'Áudios gravados',
  clipTitle: (date) => date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }),
  clipMeta: (duration, author) => `${duration} · por ${author}`,
  player: (date) => `Áudio de ${date.toLocaleString('pt-BR')}`,
  pendingTranscript: 'Transcrição pendente',
  pending: 'pendente',
  transcriptLabel: 'Transcrição',
  byAi: 'IA',
  sourceDevice: 'No aparelho',
  sourceCloud: 'Na nuvem',
  sourceMcp: 'Ferramenta externa (MCP)',
  noSpeech: 'Sem fala reconhecível.',
  sourceManual: 'Manual',
  aiTranscript: 'Transcrito pela IA',
  unknownAuthor: 'membro da mudança',
  you: 'você',
  remove: 'Remover',
  cancel: 'Cancelar',
  confirmRemove: 'Remover este áudio?',
  clearTranscript: 'Remover transcrição',
  confirmClearTranscript:
    'A transcrição atual será apagada e o áudio volta para a fila de transcrição. A gravação não será excluída.',
  transcriptCleared: 'Transcrição removida. A gravação voltou para a fila de áudios.',
  clearTranscriptError: 'Não foi possível remover a transcrição.',
  removeError: 'Não foi possível remover o áudio.',
  closedHint: 'Caixa fechada. Reabra para adicionar áudios.',
  reopenBox: 'Reabrir caixa',
  localUnavailable: 'Áudios exigem login (indisponível no modo local).',
};

export default pt;
