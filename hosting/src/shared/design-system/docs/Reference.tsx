import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import './reference.css';

export function ReferenceLayout({ index, children }: { index: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // The route is lazy: the browser may resolve an incoming fragment before sections exist.
  useEffect(() => {
    const target = document.getElementById(window.location.hash.slice(1));
    if (target && ref.current?.contains(target)) target.scrollIntoView();
  }, []);
  return (
    <div className="ds-reference" ref={ref}>
      {index}
      <div className="ds-reference__body">{children}</div>
    </div>
  );
}

interface GroupProps {
  id: string;
  intro: string;
  expanded: boolean;
  onToggle: () => void;
  children: ReactNode;
}
export function ReferenceGroup({ id, intro, expanded, onToggle, children }: GroupProps) {
  const region = useId();
  return (
    <section
      className="ds-reference__group"
      id={id}
      aria-labelledby={`${id}-heading`}
      tabIndex={-1}
    >
      <h2 id={`${id}-heading`}>
        <button type="button" onClick={onToggle} aria-expanded={expanded} aria-controls={region}>
          <code>{id}</code>
          <span>{intro}</span>
        </button>
      </h2>
      <div id={region} hidden={!expanded}>
        {expanded && children}
      </div>
    </section>
  );
}

interface EntryProps {
  name: string;
  title: string;
  description: string;
  language?: string;
  children: ReactNode;
}
export function ReferenceEntry({ name, title, description, language, children }: EntryProps) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="ds-reference__entry"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        <code>{name}</code>
        <strong lang={language}>{title}</strong>
        <span lang={language}>{description}</span>
      </summary>
      {open && <div className="ds-reference__detail">{children}</div>}
    </details>
  );
}
