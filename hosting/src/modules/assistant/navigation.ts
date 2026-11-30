import type { ModuleNavigation } from '@/shared/navigation/contribution';
import { useTranslation } from '@/shared/i18n';
import { chatPaths } from './features/chat/paths';

export function useAssistantNavigation(): ModuleNavigation {
  const { scoped: t } = useTranslation((translation) => translation.assistant.navigation);
  return { item: { id: 'assistant', to: chatPaths.home, label: t.label, icon: '✨' } };
}
