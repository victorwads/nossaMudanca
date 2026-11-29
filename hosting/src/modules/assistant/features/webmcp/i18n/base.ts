import type { Translation } from '@wads.dev/i18n-ts';

export default interface WebMcpTranslation extends Translation {
  /** Acrescentado à descrição de moveId nas ferramentas do WebMCP. */
  currentMoveHint: (name: string, id: string) => string;
}
