import type AssistantTranslation from './base';
import chat from '../features/chat/i18n/en';
import embeddings from '../features/embeddings/i18n/en';
import nano from '../features/nano/i18n/en';
import settings from '../features/settings/i18n/en';
import webmcp from '../features/webmcp/i18n/en';

const en: AssistantTranslation = {
  navigation: { label: 'Assistant' },
  chat,
  embeddings,
  nano,
  settings,
  webmcp,
};

export default en;
