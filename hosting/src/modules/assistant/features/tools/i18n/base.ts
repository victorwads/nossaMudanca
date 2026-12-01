import type { Translation } from '@wads.dev/i18n-ts';

export type ToolDomain = 'move' | 'boxes' | 'home' | 'truck' | 'chat';

interface Domain extends Translation {
  title: string;
  summary: string;
}

interface ToolLabel extends Translation {
  title: string;
  summary: string;
}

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
  domains: Record<ToolDomain, Domain>;
  countLabel: string;
  access: { read: string; write: string; remove: string };
  technical: string;
  /** One entry per tool name; a test fails when a registered tool lacks a pt/en label. */
  labels: Record<string, ToolLabel>;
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
