import type { ReactNode } from 'react';
import './styles.css';

export { AttributeTable } from './AttributeTable';
export type { DocAttribute } from './AttributeTable';
export { CodeBlock } from './CodeBlock';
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
  return (
    <main className="ds-docs">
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
}: {
  label: string;
  entries: readonly DocIndexEntry[];
  onNavigate?: (id: string) => void;
}) {
  return (
    <nav className="ds-docs__index" aria-label={label}>
      <p>{label}</p>
      <ol>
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

const formatSectionNumber = (number: number) => String(number).padStart(2, '0');

interface DocSectionProps extends DocIndexEntry {
  number?: number;
  intro?: string;
  children: ReactNode;
}

export function DocSection({ id, title, number, intro, children }: DocSectionProps) {
  return (
    <section id={id} className="ds-docs__section" tabIndex={-1} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>
        {number !== undefined && <span aria-hidden="true">{formatSectionNumber(number)}</span>}
        {title}
      </h2>
      {intro && <p>{intro}</p>}
      {children}
    </section>
  );
}
