import type NanoTranslation from './base';

const pt: NanoTranslation = {
  desktopHint:
    'Use o Chrome no computador para processar imagens e usar o Gemini Nano no aparelho.',
  enableHint: (address) => `Ative em ${address} (Serviços de IA do Chrome).`,
  pasteHint: 'Copie o endereço e cole na barra de endereços do Chrome.',
  copy: 'Copiar',
  copied: 'Endereço copiado. Cole na barra de endereços do Chrome.',
  copyFailed:
    'Não foi possível copiar. Selecione o endereço, copie manualmente e cole na barra de endereços do Chrome.',
};

export default pt;
