import { useSyncExternalStore } from 'react';
import { useAssistantRuns } from './features/chat/context/assistantRunsContext';
import type { ModuleNavigation } from '@/shared/navigation/contribution';
import { useTranslation } from '@/shared/i18n';
import { chatPaths } from './features/chat/paths';

export function useAssistantNavigation(): ModuleNavigation {
  const { scoped: t } = useTranslation((translation) => translation.assistant.navigation);
  const runs = useAssistantRuns();
  const destination = useSyncExternalStore(runs.subscribe, runs.destination);
  return {
    item: {
      id: 'assistant',
      to: destination ? chatPaths.conversation(destination.conversation.key) : chatPaths.home,
      activeRoot: chatPaths.home,
      label: t.label,
      icon: '✨',
      ...(destination?.unread ? { attentionLabel: t.newReply } : {}),
    },
  };
}
