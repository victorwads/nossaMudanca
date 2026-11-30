import type { QueryEmbedder } from '@nossa-mudanca/app-tools';

// Reuses the consented worker for the current move; no client is started by a tool.
const embedders = new Map<string, QueryEmbedder>();

export function registerQueryEmbedder(moveId: string, embed: QueryEmbedder) {
  embedders.set(moveId, embed);
  return () => {
    if (embedders.get(moveId) === embed) embedders.delete(moveId);
  };
}

export function embedActiveQuery(moveId: string, query: string): ReturnType<QueryEmbedder> {
  return embedders.get(moveId)?.(query) ?? Promise.resolve(null);
}
