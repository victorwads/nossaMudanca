import type { SemanticHit } from '../models/similarity';

// Chat and WebMCP use the same on-device worker as the furniture list. No worker is
// started here: only the active, consented provider registers its current move.
const searches = new Map<string, (query: string) => Promise<SemanticHit[]>>();

export function registerFurnitureSearch(
  moveId: string,
  search: (query: string) => Promise<SemanticHit[]>,
) {
  searches.set(moveId, search);
  return () => {
    if (searches.get(moveId) === search) searches.delete(moveId);
  };
}

export function searchActiveFurniture(moveId: string, query: string): Promise<SemanticHit[]> {
  return (
    searches
      .get(moveId)?.(query)
      .catch(() => []) ?? Promise.resolve([])
  );
}
