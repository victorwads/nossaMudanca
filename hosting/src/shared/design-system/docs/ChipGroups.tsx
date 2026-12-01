import type { ReactNode } from 'react';

export interface DocChipGroup {
  id: string;
  title: string;
  summary: string;
  icon: ReactNode;
  count: { value: number; label: string };
  items: readonly string[];
}

/** Overview of named things (for example tools) grouped by domain. */
export function DocChipGroups({ groups }: { groups: readonly DocChipGroup[] }) {
  return (
    <ul className="ds-docs-chipgroups">
      {groups.map(({ id, title, summary, icon, count, items }) => (
        <li key={id}>
          <header>
            <span className="ds-docs-chipgroups__icon">{icon}</span>
            <strong>{title}</strong>
            <span
              className="ds-docs-chipgroups__count"
              aria-label={`${count.label}: ${count.value}`}
            >
              {count.value}
            </span>
          </header>
          <p>{summary}</p>
          <ul>
            {items.map((item) => (
              <li key={item}>
                <code>{item}</code>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
