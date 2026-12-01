import { createContext, useContext } from 'react';
import type { OpenAiAccountSnapshot } from '../services/openAiAccountService';
import type { OpenAiDeviceConfig, OpenAiTier } from '../services/openAiDeviceStorage';

interface OpenAiAccount {
  uid: string | null;
  config: OpenAiDeviceConfig;
  snapshot: OpenAiAccountSnapshot | null;
  migrationAvailable: boolean;
  legacyActive: boolean;
  readError: boolean;
  save: (config: OpenAiDeviceConfig) => Promise<boolean>;
  remove: () => Promise<boolean>;
  migrate: () => Promise<boolean>;
  setTier: (tier: OpenAiTier) => Promise<boolean>;
}

export const OpenAiAccountContext = createContext<OpenAiAccount | null>(null);

export function useOpenAiAccount() {
  const account = useContext(OpenAiAccountContext);
  if (!account) throw new Error('Missing OpenAI account provider');
  return account;
}
