/**
 * Textos enviados ao MODELO (não à tela), em português como as descrições das ferramentas
 * de @nossa-mudanca/app-tools; o modelo responde no idioma do usuário.
 */
const REJECTED = 'O usuário recusou esta ação. Não tente de novo sem ele pedir.';
const UNKNOWN_TOOL = 'Ferramenta desconhecida: ';
const IMAGE_BUDGET =
  'Esta imagem excedeu o limite de dados visuais desta resposta e não foi anexada.';
const IMAGE_UNSUPPORTED = 'Formato de imagem não suportado para visão; nenhum pixel foi enviado.';

const INVALID_PRESENTATION =
  'Use uma referência válida da mudança aberta, retornada por uma ferramenta de dados.';
const MEDIA_UNAVAILABLE = 'A mídia não está mais disponível.';

export const modelMessages = {
  rejected: REJECTED,
  unknownTool: (name: string) => UNKNOWN_TOOL + name,
  invalidPresentation: INVALID_PRESENTATION,
  mediaUnavailable: MEDIA_UNAVAILABLE,
  imageBudget: IMAGE_BUDGET,
  imageUnsupported: IMAGE_UNSUPPORTED,
};
