const STORAGE_KEY = 'nossa-mudanca:assistant:speech-rate';

export const speechRateRange = { min: 1, max: 3, step: 0.1 } as const;
export const defaultSpeechRate = 1.3;

type PreferenceStorage = () => Pick<Storage, 'getItem' | 'setItem'>;

export function normalizeSpeechRate(value: number): number {
  if (!Number.isFinite(value)) return defaultSpeechRate;
  const clamped = Math.max(speechRateRange.min, Math.min(speechRateRange.max, value));
  return Math.round(clamped * 10) / 10;
}

export function readSpeechRate(storage: PreferenceStorage) {
  try {
    const saved = storage().getItem(STORAGE_KEY)?.trim();
    return saved ? normalizeSpeechRate(Number(saved)) : defaultSpeechRate;
  } catch {
    return defaultSpeechRate;
  }
}

export function writeSpeechRate(storage: PreferenceStorage, value: number) {
  try {
    storage().setItem(STORAGE_KEY, String(normalizeSpeechRate(value)));
  } catch {
    // Keep the in-memory setting when the browser blocks localStorage.
  }
}
