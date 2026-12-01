import type { MediaSource } from '@nossa-mudanca/app-tools';

export function mediaSourceLabel(
  source: MediaSource | null | undefined,
  by: 'ai' | 'user' | null,
  labels: { manual: string; device: string; cloud: string; ai: string },
) {
  if (!source) return by === 'ai' ? labels.ai : by === 'user' ? labels.manual : null;
  switch (source.via) {
    case 'manual':
      return labels.manual;
    case 'mcp':
      return 'MCP';
    case 'device':
      return `${labels.device} · ${source.model}`;
    case 'cloud':
      return `${labels.cloud} · ${source.model}`;
    case 'mixed':
      return source.models.join(' + ');
  }
}
