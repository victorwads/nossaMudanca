import type NanoTranslation from './base';

const pt: NanoTranslation = {
  toolsTitle: 'Ferramentas do Assistente local indisponíveis',
  toolsSteps:
    'No Chrome para computador, cole o endereço abaixo, selecione Enabled em Prompt API Tool Use e reinicie o navegador. Se a opção não aparecer, esta versão do Chrome não oferece o recurso.',
  copyTools: 'Copiar endereço da opção',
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
