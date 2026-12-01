import type AssistantTranslation from './base';
import chat from '../features/chat/i18n/pt';
import embeddings from '../features/embeddings/i18n/pt';
import nano from '../features/nano/i18n/pt';
import settings from '../features/settings/i18n/pt';
import tools from '../features/tools/i18n/pt';
import webmcp from '../features/webmcp/i18n/pt';

const pt: AssistantTranslation = {
  navigation: { label: 'Assistente', newReply: 'Nova resposta' },
  chat,
  embeddings,
  nano,
  settings,
  tools,
  webmcp,
};

export default pt;
