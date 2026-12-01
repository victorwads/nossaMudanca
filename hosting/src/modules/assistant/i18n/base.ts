import type { Translation } from '@wads.dev/i18n-ts';
import type ChatTranslation from '../features/chat/i18n/base';
import type EmbeddingsTranslation from '../features/embeddings/i18n/base';
import type NanoTranslation from '../features/nano/i18n/base';
import type AiSettingsTranslation from '../features/settings/i18n/base';
import type ToolsTranslation from '../features/tools/i18n/base';
import type WebMcpTranslation from '../features/webmcp/i18n/base';

export default interface AssistantTranslation extends Translation {
  navigation: { label: string; newReply: string };
  chat: ChatTranslation;
  embeddings: EmbeddingsTranslation;
  nano: NanoTranslation;
  settings: AiSettingsTranslation;
  tools: ToolsTranslation;
  webmcp: WebMcpTranslation;
}
