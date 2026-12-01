/** Provenance of an individual media result. Missing source means unknown (legacy). */
export type MediaSource =
  | { via: 'device' | 'cloud' | 'mcp'; model: string; at: string }
  | { via: 'mixed'; models: string[]; at: string }
  | { via: 'manual'; at: string };

export const mcpMediaSource = (at: string): MediaSource => ({ via: 'mcp', model: 'mcp', at });

export function mediaTextPatch(field: "description" | "extractedText" | "transcript", text: string, at: string) {
  const prefix = { description: "described", extractedText: "extracted", transcript: "transcribed" }[field];
  return { [field]: text, [`${prefix}By`]: "ai", [`${prefix}At`]: at, [`${prefix}Source`]: mcpMediaSource(at), updatedAt: at };
}

export function readMediaSource(value: unknown): MediaSource | undefined {
  if (typeof value !== 'object' || !value || !('via' in value) || !('at' in value) || typeof value.at !== 'string') return undefined;
  const { via, at } = value;
  if (via === 'manual') return { via, at };
  if (via === 'mixed' && 'models' in value && Array.isArray(value.models)) {
    const models = (value.models as unknown[]).filter((model): model is string => typeof model === 'string' && Boolean(model));
    if (models.length > 1) return { via, models, at };
  }
  if ((via === 'device' || via === 'cloud' || via === 'mcp') && 'model' in value && typeof value.model === 'string' && value.model) {
    return { via, model: value.model, at };
  }
  return undefined;
}
