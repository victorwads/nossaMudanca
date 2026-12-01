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
  updateTitle: 'Atualizações do app',
  appBuild: (version) => `Versão atual: ${version}`,
  checkForUpdates: 'Procurar atualizações',
  updateNow: 'Atualizar agora',
  updatesUnavailable: 'Não é possível procurar atualizações aqui.',
  updatesChecking: 'Procurando atualizações…',
  updatesCurrent: 'Você já está na versão mais recente.',
  updatesAvailable: 'Nova versão disponível. A página será recarregada ao atualizar.',
  updatesOffline: 'Sem conexão. Conecte-se à internet para procurar atualizações.',
  updatesError: 'Não foi possível procurar atualizações. Tente novamente.',
  updatesApplying: 'Atualizando…',
  updatesApplyError: 'Não foi possível atualizar. Tente novamente.',
  storageTitle: 'Armazenamento',
  aiTitle: 'IA',
  deviceTitle: 'Uso total no navegador',
  mediaCacheTitle: 'Fotos e áudios neste aparelho',
  offlineDataTitle: 'Dados offline',
  megabytes: (value) => `${value} MB`,
  measuring: 'Medindo o cache local…',
  measureError: 'Não foi possível medir o cache local. Você ainda pode tentar limpá-lo.',
  deviceUsage: (used, quota) => `${used} MB usados de ${quota} MB disponíveis`,
  deviceUsageUnknown: 'O navegador não informa o espaço usado.',
  cachedPhotos: 'Cópias de fotos',
  cachedAudios: 'Cópias de áudios',
  cachedAiModel: (megabytes) => `Modelo de IA (busca inteligente): ${megabytes} MB`,
  cachedOther: (megabytes) => `App e outros arquivos: ${megabytes} MB`,
  clearMedia: 'Limpar cache de mídia',
  confirmClearMedia:
    'Limpar as cópias locais de fotos e áudios? Os arquivos da mudança e os envios pendentes não são apagados. As cópias serão baixadas de novo quando você abrir a mídia com internet.',
  mediaCleared: 'Cache de fotos e áudios limpo.',
  mediaCacheHint:
    'As cópias locais poupam downloads. Limpar o cache libera espaço sem apagar arquivos da mudança nem envios pendentes.',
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
