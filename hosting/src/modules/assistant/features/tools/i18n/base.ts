import type { Translation } from '@wads.dev/i18n-ts';

export default interface ToolsTranslation extends Translation {
  link: string;
  title: string;
  subtitle: string;
  back: string;
  search: string;
  placeholder: string;
  index: string;
  empty: string;
  clear: string;
  fields: string;
  move: string;
  boxes: string;
  home: string;
  truck: string;
  chat: string;
  noInput: string;
  example: string;
  copy: string;
  copied: string;
  copyFailed: string;
  attributes: {
    attribute: string;
    type: string;
    required: string;
    description: string;
    yes: string;
    no: string;
  };
}
