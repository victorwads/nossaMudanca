export const jsonBytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;
