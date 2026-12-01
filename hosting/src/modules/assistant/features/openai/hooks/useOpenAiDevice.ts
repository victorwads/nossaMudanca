import { useOpenAiAccount } from '../context/OpenAiAccountContext';

const empty = { apiKey: '', tier: 'flex' } as const;

/** Use the shared, account-scoped Firestore replica (legacy browser key until migration). */
export function useOpenAiDevice(uid: string | null) {
  const account = useOpenAiAccount();
  return uid !== null && uid === account.uid ? account.config : empty;
}
