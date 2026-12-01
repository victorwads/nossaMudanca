import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import './styles.css';

export { AttributeTable } from './AttributeTable';
export type { DocAttribute } from './AttributeTable';
export { CodeBlock } from './CodeBlock';
export { DocChipGroups } from './ChipGroups';
export type { DocChipGroup } from './ChipGroups';
export { ReferenceLayout, ReferenceGroup, ReferenceEntry } from './Reference';

export interface DocIndexEntry {
  id: string;
  title: string;
}

interface GuideProps {
  title: string;
  subtitle: string;
  eyebrow: string;
  index: ReactNode;
  children: ReactNode;
}

export function DocumentationGuide({ title, subtitle, eyebrow, index, children }: GuideProps) {
  const guide = useRef<HTMLElement>(null);
  useEffect(() => {
    const section = document.getElementById(window.location.hash.slice(1));
    if (section && guide.current?.contains(section)) section.scrollIntoView();
  }, []);
  return (
    <main className="ds-docs" ref={guide}>
      <header className="ds-docs__hero">
        <span className="ds-docs__eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </header>
      <div className="ds-docs__layout">
        {index}
        <div className="ds-docs__sections">{children}</div>
      </div>
    </main>
  );
}

export function DocIndex({
  label,
  entries,
  onNavigate,
  compactId,
}: {
  label: string;
  entries: readonly DocIndexEntry[];
  onNavigate?: (id: string) => void;
  compactId?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  return (
    <nav
      className="ds-docs__index"
      aria-label={label}
      id={compactId}
      tabIndex={compactId ? -1 : undefined}
    >
      <p>{label}</p>
      {compactId && (
        <button
          type="button"
          className="ds-docs__index-toggle"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded(!expanded)}
        >
          {label}
        </button>
      )}
      <ol id={listId}>
        {entries.map(({ id, title }, index) => (
          <li key={id}>
            <a href={`#${id}`} onClick={() => onNavigate?.(id)}>
              <span aria-hidden="true">{formatSectionNumber(index + 1)}</span>
              {title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function DocNotes({ entries }: { entries: Readonly<Record<string, string>> }) {
  return (
    <dl className="ds-docs__notes">
      {Object.entries(entries).map(([term, detail]) => (
        <div key={term}>
          <dt>{term}</dt>
          <dd>{detail}</dd>
        </div>
      ))}
    </dl>
  );
}

const formatSectionNumber = (number: number) => String(number).padStart(2, '0');

interface DocSectionProps extends DocIndexEntry {
  number?: number;
  intro?: string;
  backLink?: { id: string; label: string };
  children: ReactNode;
}

export function DocSection({ id, title, number, intro, children, backLink }: DocSectionProps) {
  return (
    <section id={id} className="ds-docs__section" tabIndex={-1} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>
        {number !== undefined && <span aria-hidden="true">{formatSectionNumber(number)}</span>}
        {title}
      </h2>
      {intro && <p>{intro}</p>}
      {children}
      {backLink && (
        <a className="ds-docs__back" href={`#${backLink.id}`}>
          {backLink.label}
        </a>
      )}
    </section>
  );
}
