/** Prune empty JSON values, never shorten text or discard nonempty evidence. */
export function pruneToolPayload(value: unknown): unknown {
  if (value === null || value === undefined || value === "") return undefined;
  if (Array.isArray(value)) {
    const items = (value as unknown[]).map(pruneToolPayload).filter((item) => item !== undefined);
    return items.length ? items : undefined;
  }
  if (typeof value === "object" && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)) {
    const entries = Object.entries(value as Record<string, unknown>)
      .map(([key, item]) => [key, pruneToolPayload(item)] as const)
      .filter(([, item]) => item !== undefined);
    return entries.length ? Object.fromEntries(entries) : undefined;
  }
  return value;
}

export const serializeToolPayload = (result: unknown) => JSON.stringify(pruneToolPayload(result) ?? {});
