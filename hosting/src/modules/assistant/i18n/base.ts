import type { Translation } from '@wads.dev/i18n-ts';
import type WebMcpTranslation from '../features/webmcp/i18n/base';

export default interface AssistantTranslation extends Translation {
  webmcp: WebMcpTranslation;
}
