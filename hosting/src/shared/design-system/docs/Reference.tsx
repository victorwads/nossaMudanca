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
  title: string;
  intro: string;
  icon?: ReactNode;
  count?: { value: number; label: string };
  expanded: boolean;
  onToggle: () => void;
  children: ReactNode;
}
export function ReferenceGroup({
  id,
  title,
  intro,
  icon,
  count,
  expanded,
  onToggle,
  children,
}: GroupProps) {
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
          {icon && <span className="ds-reference__icon">{icon}</span>}
          <span className="ds-reference__heading">
            <strong>{title}</strong>
            <code>{id}</code>
          </span>
          <span className="ds-reference__summary">{intro}</span>
          {count && (
            <span className="ds-reference__count" aria-label={`${count.label}: ${count.value}`}>
              {count.value}
            </span>
          )}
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
  icon?: ReactNode;
  badge?: { label: string; tone: 'read' | 'write' | 'remove' } | undefined;
  /** Original text kept for people who audit what the model receives. */
  note?: { label: string; text: string; language?: string };
  children: ReactNode;
}
export function ReferenceEntry({
  name,
  title,
  description,
  icon,
  badge,
  note,
  children,
}: EntryProps) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="ds-reference__entry"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        <span className="ds-reference__name">
          {icon}
          <code>{name}</code>
        </span>
        <span className="ds-reference__title">
          <strong>{title}</strong>
          {badge && <small data-tone={badge.tone}>{badge.label}</small>}
        </span>
        <span className="ds-reference__description">{description}</span>
      </summary>
      {open && (
        <div className="ds-reference__detail">
          {children}
          {note && (
            <p className="ds-reference__note">
              <strong>{note.label}</strong>
              <span lang={note.language}>{note.text}</span>
            </p>
          )}
        </div>
      )}
    </details>
  );
}
