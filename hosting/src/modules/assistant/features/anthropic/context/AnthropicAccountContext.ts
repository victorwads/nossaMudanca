import { createContext, useContext } from 'react';
import type { AnthropicAccountSnapshot } from '../services/anthropicAccountService';
import type { AnthropicConfig } from '../services/anthropicConfig';

interface AnthropicAccount {
  uid: string | null;
  config: AnthropicConfig;
  snapshot: AnthropicAccountSnapshot | null;
  readError: boolean;
  /** The model picked by the user; null while the newest Haiku (or the built-in default) applies. */
  storedModel: string | null;
  /** The account's model list: null until fetched (or when it failed); only for the picker. */
  modelIds: readonly string[] | null;
  save: (apiKey: string) => Promise<boolean>;
  remove: () => Promise<boolean>;
  setModel: (model: string) => Promise<boolean>;
}

export const AnthropicAccountContext = createContext<AnthropicAccount | null>(null);

export function useAnthropicAccount() {
  const account = useContext(AnthropicAccountContext);
  if (!account) throw new Error('Missing Anthropic account provider');
  return account;
}
