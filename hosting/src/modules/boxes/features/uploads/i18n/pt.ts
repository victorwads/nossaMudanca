import type UploadsTranslation from './base';

const pt: UploadsTranslation = {
  saving: 'Salvando no aparelho…',
  queued: 'Na fila',
  uploading: (percent) => `Enviando… ${percent}%`,
  errorFailed: 'Erro ao enviar (sem internet ou servidor). Fica salvo no aparelho.',
  errorDenied: 'Erro: sem permissão para enviar nesta mudança.',
  errorGone: 'Erro: a caixa ou o item não existe mais.',
  retry: 'Tentar de novo',
  discard: 'Descartar',
  confirmDiscard: 'Descartar este envio? O arquivo será apagado do aparelho e não será enviado.',
  pendingPhotoAlt: 'Foto aguardando envio',
  indicator: (count, percent) => `⬆️ ${count} · ${percent}%`,
  indicatorErrors: (count) => `⚠️ ${count} com erro`,
  settingsTitle: 'Envios pendentes',
  settingsHint:
    'Fotos e áudios guardados neste aparelho até chegarem à nuvem. Eles continuam aqui mesmo se você fechar o app.',
  settingsEmpty: 'Nenhum envio pendente.',
  settingsUnsaved: 'Há envios que ainda não foram salvos no aparelho: não feche a página agora.',
  photosLabel: 'Fotos pendentes',
  audiosLabel: 'Áudios pendentes',
  whereLabel: 'Onde',
  boxPhoto: (boxCode) => `Foto da caixa ${boxCode}`,
  itemPhoto: (boxCode) => `Foto de item da caixa ${boxCode}`,
  boxAudio: (boxCode) => `Áudio da caixa ${boxCode}`,
  capturedAt: (date) => date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }),
};

export default pt;
