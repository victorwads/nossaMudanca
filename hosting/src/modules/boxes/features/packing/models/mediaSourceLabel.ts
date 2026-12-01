import type { MediaSource } from '@nossa-mudanca/app-tools';

interface SourceLabels {
  manual: string;
  device: string;
  cloud: string;
  mcp: string;
  ai: string;
}

function withModel(label: string, model: string) {
  return `${label} · ${model}`;
}

/** Formats recorded provenance for display, without attributing legacy AI results to a provider. */
export function mediaSourceLabel(
  source: MediaSource | null | undefined,
  by: 'ai' | 'user' | null,
  labels: SourceLabels,
): readonly string[] | null {
  if (!source) return by === 'ai' ? [labels.ai] : by === 'user' ? [labels.manual] : null;
  switch (source.via) {
    case 'manual':
      return [labels.manual];
    case 'mcp':
      return [
        source.model.toLowerCase() === 'mcp' ? labels.mcp : withModel(labels.mcp, source.model),
      ];
    case 'device':
      return [withModel(labels.device, source.model)];
    case 'cloud':
      return [withModel(labels.cloud, source.model)];
    case 'mixed': {
      // The audio queue stores the on-device model first, followed by the Vertex model.
      const [device, ...cloud] = source.models;
      return [
        ...(device ? [withModel(labels.device, device)] : []),
        ...cloud.map((model) => withModel(labels.cloud, model)),
      ];
    }
  }
}
