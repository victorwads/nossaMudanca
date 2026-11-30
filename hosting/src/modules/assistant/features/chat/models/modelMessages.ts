/**
 * Textos enviados ao MODELO (não à tela), em português como as descrições das ferramentas
 * de @nossa-mudanca/app-tools; o modelo responde no idioma do usuário.
 */
const REJECTED = 'O usuário recusou esta ação. Não tente de novo sem ele pedir.';
const UNKNOWN_TOOL = 'Ferramenta desconhecida: ';
const IMAGE_OMITTED = 'A imagem não é enviada no chat; use a descrição da foto.';

export const modelMessages = {
  rejected: REJECTED,
  unknownTool: (name: string) => UNKNOWN_TOOL + name,
  imageOmitted: IMAGE_OMITTED,
};
