import { useEffect, useMemo, type ReactNode } from 'react';
import { LOCAL_MOVE_ID, useMoves } from '@/modules/moves';
import { useAiSettings } from '../../settings/context/aiSettingsContext';
import { useAnthropicDevice } from '../../anthropic/hooks/useAnthropicDevice';
import { useOpenAiDevice } from '../../openai/hooks/useOpenAiDevice';
import { createAssistantRuns } from '../services/assistantRuns';
import { AssistantRunsContext } from './assistantRunsContext';

export function AssistantRunsProvider({ children }: { children: ReactNode }) {
  const { uid, settings } = useAiSettings();
  const openAi = useOpenAiDevice(uid);
  const anthropic = useAnthropicDevice(uid);
  const moveId = useMoves().current?.id ?? LOCAL_MOVE_ID;
  const runs = useMemo(() => createAssistantRuns({ uid, moveId }), [uid, moveId]);
  useEffect(
    () => () => runs.dispose(),
    [runs, settings.enabled, settings.textProvider, openAi.apiKey, openAi.tier, anthropic.apiKey],
  );
  return <AssistantRunsContext.Provider value={runs}>{children}</AssistantRunsContext.Provider>;
}
