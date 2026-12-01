import { createContext, useContext } from 'react';
import type { createAssistantRuns } from '../services/assistantRuns';

export const AssistantRunsContext = createContext<ReturnType<typeof createAssistantRuns> | null>(
  null,
);

export function useAssistantRuns() {
  const store = useContext(AssistantRunsContext);
  if (!store) throw new Error('Missing assistant runs provider');
  return store;
}
