import { useMemo, useSyncExternalStore } from 'react';
import {
  parseOpenAiStorage,
  readOpenAiStorage,
  watchOpenAiStorage,
} from '../services/openAiDeviceStorage';

export function useOpenAiDevice(uid: string | null) {
  const raw = useSyncExternalStore(
    watchOpenAiStorage,
    () => readOpenAiStorage(uid),
    () => null,
  );
  return useMemo(() => parseOpenAiStorage(raw), [raw]);
}
