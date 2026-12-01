import { useState } from 'react';
import { toolReference } from '../toolReference';

type Module = (typeof toolReference)[number]['module'];
interface ToolLabel {
  title: string;
  summary: string;
}

/** Matches the technical name and, when given, the title and summary shown to people. */
export function matchingGroups(query: string, labels?: Readonly<Record<string, ToolLabel>>) {
  const needle = query.trim().toLowerCase();
  const groups = new Map<Module, typeof toolReference>();
  for (const tool of toolReference) {
    const label = labels?.[tool.name];
    const searchable = [tool.name, tool.title, label?.title, label?.summary];
    if (!searchable.some((text) => text?.toLowerCase().includes(needle))) continue;
    const group = groups.get(tool.module);
    if (group) group.push(tool);
    else groups.set(tool.module, [tool]);
  }
  return Array.from(groups, ([id, tools]) => ({ id, title: id, tools }));
}

export function useAssistantToolsViewModel(labels: Readonly<Record<string, ToolLabel>>) {
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const groups = matchingGroups(query, labels);
  function search(value: string) {
    setQuery(value);
    setCollapsed([]);
  }
  function expand(id: string) {
    setCollapsed((previous) => previous.filter((value) => value !== id));
  }
  function toggle(id: string) {
    setCollapsed((previous) =>
      previous.includes(id) ? previous.filter((value) => value !== id) : [...previous, id],
    );
  }
  return { query, search, groups, collapsed, expand, toggle };
}
