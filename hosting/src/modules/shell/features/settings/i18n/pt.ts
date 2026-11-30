import type SettingsTranslation from './base';

const pt: SettingsTranslation = {
  title: 'Configurações',
  subtitle: 'Aparência, armazenamento e IA.',
  appearanceTitle: 'Aparência',
  appearanceSummary: (theme, language) => `${theme} · ${language}`,
  themeAutoShort: 'Tema automático',
  languageAutoShort: 'Idioma automático',
  themeLabel: 'Tema',
  themeAuto: 'Automático (segue o sistema)',
  themeLight: 'Claro',
  themeDark: 'Escuro',
  languageLabel: 'Idioma do app',
  languageAuto: 'Automático (segue o sistema)',
  storageTitle: 'Armazenamento',
  storageSummary: 'Nuvem, este aparelho e modelo de IA.',
  aiTitle: 'IA',
  aiSummary: 'Serviços de IA, busca inteligente e consumo.',
  deviceTitle: 'Neste aparelho',
  measuring: 'Calculando…',
  measureError: 'Não foi possível medir o armazenamento deste aparelho.',
  deviceUsage: (used, quota) => `${used} MB usados de ${quota} MB disponíveis`,
  deviceUsageUnknown: 'O navegador não informa o espaço usado.',
  cachedPhotos: (megabytes) => `Fotos em cache: ${megabytes} MB`,
  cachedAudios: (megabytes) => `Áudios em cache: ${megabytes} MB`,
  cachedAiModel: (megabytes) => `Modelo de IA (busca inteligente): ${megabytes} MB`,
  cachedOther: (megabytes) => `App e outros arquivos: ${megabytes} MB`,
  clearMedia: 'Limpar cache local de fotos e áudios',
  confirmClearMedia:
    'Apagar as fotos e os áudios guardados neste aparelho? Eles voltam a ser baixados quando forem abertos.',
  mediaCleared: 'Cache de fotos e áudios limpo.',
  clearOffline: 'Limpar dados offline',
  clearOfflineHint:
    'Apaga a cópia local das caixas e recarrega o app. Alterações ainda não sincronizadas podem ser perdidas.',
  confirmClearOffline:
    'Apagar os dados offline deste aparelho e recarregar o app? Alterações feitas sem internet e ainda não sincronizadas serão perdidas.',
  clearOfflineFailed:
    'Não foi possível limpar os dados offline. Feche as outras abas do app e tente de novo. O app será recarregado.',
};

export default pt;
