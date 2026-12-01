import type SettingsTranslation from './base';

const pt: SettingsTranslation = {
  title: 'Configurações',
  subtitle: 'Aparência, armazenamento e IA.',
  appearanceTitle: 'Aparência',
  themeLabel: 'Tema',
  themeAuto: 'Automático (segue o sistema)',
  themeLight: 'Claro',
  themeDark: 'Escuro',
  languageLabel: 'Idioma do app',
  languageAuto: 'Automático (segue o sistema)',
  storageTitle: 'Armazenamento',
  aiTitle: 'IA',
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
  mediaCacheHint:
    'As cópias locais evitam novos downloads. Limpar libera espaço neste aparelho sem apagar arquivos da mudança.',
  clearMediaFailed: 'Não foi possível limpar as cópias locais. Tente novamente.',
  clearOffline: 'Limpar dados offline',
  clearOfflineHint:
    'Apaga a cópia local das caixas e recarrega o app. Alterações ainda não sincronizadas podem ser perdidas.',
  confirmClearOffline:
    'Apagar os dados offline deste aparelho e recarregar o app? Alterações feitas sem internet e ainda não sincronizadas serão perdidas.',
  clearOfflineFailed:
    'Não foi possível limpar os dados offline. Feche as outras abas do app e tente de novo. O app será recarregado.',
};

export default pt;
