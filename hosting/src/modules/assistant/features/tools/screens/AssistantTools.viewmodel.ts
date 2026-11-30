import { useState } from 'react';
import { toolReference } from '../toolReference';

type Module = (typeof toolReference)[number]['module'];

export function matchingGroups(query: string) {
  const needle = query.trim().toLowerCase();
  const groups = new Map<Module, typeof toolReference>();
  for (const tool of toolReference) {
    if (!tool.name.toLowerCase().includes(needle) && !tool.title.toLowerCase().includes(needle))
      continue;
    const group = groups.get(tool.module);
    if (group) group.push(tool);
    else groups.set(tool.module, [tool]);
  }
  return Array.from(groups, ([id, tools]) => ({ id, title: id, tools }));
}

export function useAssistantToolsViewModel() {
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const groups = matchingGroups(query);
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
