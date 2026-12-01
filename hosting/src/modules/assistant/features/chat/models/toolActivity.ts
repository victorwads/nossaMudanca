import { appToolMetadata, assistantUiTools } from '@nossa-mudanca/app-tools';
import type { AppLanguage } from '@/shared/i18n';

const byName = new Map<string, (typeof appToolMetadata)[number]>(
  appToolMetadata.map((tool) => [tool.name, tool]),
);

/** Old turns retain their original technical name in the expanded transcript. */
export function toolActivity(name: string, language: AppLanguage, fallback: string) {
  const presentation = Object.hasOwn(assistantUiTools, name)
    ? assistantUiTools[name as keyof typeof assistantUiTools]
    : undefined;
  const tool =
    presentation ??
    byName.get(name) ??
    (name === 'move_get_overview' ? byName.get('move_get') : undefined);
  return { icon: tool?.icon ?? 'wrench', title: tool?.progressLabel[language] ?? fallback };
}
