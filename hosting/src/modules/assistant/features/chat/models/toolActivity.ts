import { appToolMetadata, assistantUiTools, type ToolSummary } from '@nossa-mudanca/app-tools';
import type { AppLanguage } from '@/shared/i18n';
import { ENABLE_DOMAINS } from './chatToolCatalog';

// Keep the label for saved transcripts; this action is no longer offered to models.
const LEGACY_DESCRIBE = 'tools_describe';
import type ChatTranslation from '../i18n/base';
import { PRESENTATION_TOOL } from './chatPresentation';

const byName = new Map<string, (typeof appToolMetadata)[number]>(
  appToolMetadata.map((tool) => [tool.name, tool]),
);

function legacyTool(name: string) {
  if (name === 'move_get_overview') return byName.get('move_get');
  if (name === 'boxes_list_boxes_needing_review') return byName.get('boxes_list_pending_review');
  return undefined;
}

export function summarizeTool(name: string, response: unknown): ToolSummary | undefined {
  if (!response || typeof response !== 'object' || !('result' in response) || 'error' in response)
    return undefined;
  return (byName.get(name) ?? legacyTool(name))?.summarize?.(response.result);
}

/** The complete JSON remains in the disclosure. Old non-JSON/truncated results have no summary. */
export function historicalToolSummary(
  name: string,
  formatted: string | null,
): ToolSummary | undefined {
  if (!formatted) return undefined;
  try {
    return summarizeTool(name, JSON.parse(formatted));
  } catch {
    return undefined;
  }
}

/** Old turns retain their original technical name in the expanded transcript. */
export function toolActivity(
  name: string,
  language: AppLanguage,
  fallback: string,
  discovery?: { copy: ChatTranslation['tool']; args: Record<string, unknown> },
) {
  if (discovery && (name === ENABLE_DOMAINS || name === LEGACY_DESCRIBE)) {
    const values = name === ENABLE_DOMAINS ? discovery.args.domains : discovery.args.names;
    const names = (Array.isArray(values) ? (values as unknown[]) : [])
      .flatMap((value) => {
        if (typeof value !== 'string') return [];
        if (name === ENABLE_DOMAINS)
          return Object.entries(discovery.copy.domains)
            .filter(([id]) => id === value)
            .map(([, label]) => label);
        return [byName.get(value)?.progressLabel[language] ?? value];
      })
      .join(', ');
    return name === ENABLE_DOMAINS
      ? { icon: 'layers', title: discovery.copy.openingDomains(names) }
      : { icon: 'wrench', title: discovery.copy.loadingTools(names) };
  }
  const presentation = name === PRESENTATION_TOOL ? assistantUiTools[PRESENTATION_TOOL] : undefined;
  const tool = presentation ?? byName.get(name) ?? legacyTool(name);
  return { icon: tool?.icon ?? 'wrench', title: tool?.progressLabel[language] ?? fallback };
}
