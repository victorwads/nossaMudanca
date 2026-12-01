import { useAnthropicAccount } from '../context/AnthropicAccountContext';
import type { AnthropicConfig } from '../services/anthropicConfig';

const empty: AnthropicConfig = { apiKey: '' };

/** The shared, account-scoped Anthropic key and model (empty for another or no account). */
export function useAnthropicDevice(uid: string | null) {
  const account = useAnthropicAccount();
  return uid !== null && uid === account.uid ? account.config : empty;
}
