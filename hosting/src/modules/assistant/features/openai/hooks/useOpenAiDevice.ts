import { useOpenAiAccount } from '../context/OpenAiAccountContext';
import type { OpenAiDeviceConfig } from '../services/openAiDeviceStorage';

const empty: OpenAiDeviceConfig = { apiKey: '', tier: 'flex' };

/** Use the shared, account-scoped Firestore replica (legacy browser key until migration). */
export function useOpenAiDevice(uid: string | null) {
  const account = useOpenAiAccount();
  return uid !== null && uid === account.uid ? account.config : empty;
}
