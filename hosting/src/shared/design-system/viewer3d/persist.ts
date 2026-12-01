import { useCallback, useState } from 'react';

const PREFIX = 'ds-scene3d:';

function storage() {
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
}

export function readSession<T>(key: string, valid: (value: unknown) => value is T): T | undefined {
  try {
    const raw = storage()?.getItem(PREFIX + key);
    if (raw === null || raw === undefined) return undefined;
    const value: unknown = JSON.parse(raw);
    return valid(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

export function writeSession(key: string, value: unknown) {
  try {
    storage()?.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* Storage disabled or full: keep the choice in memory only. */
  }
}

/**
 * useState that survives F5 in the same tab (sessionStorage). Without a scope it is
 * plain in-memory state, so previews and embedded viewers never share choices.
 */
export function useSessionState<T>(
  scope: string | undefined,
  name: string,
  initial: T | (() => T),
  valid: (value: unknown) => value is T,
) {
  const key = scope ? `${scope}:${name}` : undefined;
  const [value, setValue] = useState<T>(() => {
    const stored = key ? readSession(key, valid) : undefined;
    if (stored !== undefined) return stored;
    return typeof initial === 'function' ? (initial as () => T)() : initial;
  });
  const set = useCallback(
    (next: T) => {
      setValue(next);
      if (key) writeSession(key, next);
    },
    [key],
  );
  return [value, set] as const;
}

export const oneOf =
  <const T extends string>(...values: readonly T[]) =>
  (value: unknown): value is T =>
    typeof value === 'string' && (values as readonly string[]).includes(value);

export const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';

export const inRange =
  (min: number, max: number) =>
  (value: unknown): value is number =>
    typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

export const isVisibility = (
  value: unknown,
): value is { names: boolean; dimensions: boolean; areaNames: boolean } =>
  typeof value === 'object' &&
  value !== null &&
  ['names', 'dimensions', 'areaNames'].every(
    (key) => typeof (value as Record<string, unknown>)[key] === 'boolean',
  );
