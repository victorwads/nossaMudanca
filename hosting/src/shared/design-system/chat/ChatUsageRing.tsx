import { useEffect, useId, useRef, useState } from 'react';

interface UsageRingProps {
  label: string;
  value: number;
  max: number;
  warning: boolean;
  total: string;
  details: readonly { label: string; value: string }[];
  note?: string | undefined;
  nearLabel: string;
}

/** Compact usage indicator: preview on hover/focus, pin on activation. */
export function ChatUsageRing({
  label,
  value,
  max,
  warning,
  total,
  details,
  note,
  nearLabel,
}: UsageRingProps) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setPinned(false);
      setDismissed(true);
    }
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) {
        setPinned(false);
        setDismissed(true);
      }
    }
    document.addEventListener('keydown', escape);
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('keydown', escape);
      document.removeEventListener('pointerdown', outside);
    };
  }, []);
  return (
    <div
      className="ds-chat__usage-ring"
      ref={root}
      data-pinned={pinned}
      data-dismissed={dismissed}
      data-warning={warning}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'touch') setDismissed(false);
      }}
    >
      <button
        type="button"
        className="ds-chat__usage-trigger"
        aria-label={label}
        aria-describedby={id}
        aria-expanded={pinned}
        aria-controls={`${id}-details`}
        onFocus={() => setDismissed(false)}
        onClick={() => {
          setPinned(!pinned);
          setDismissed(pinned);
        }}
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" fill="none">
          <circle className="ds-chat__usage-track" cx="10" cy="10" r="8" />
          {percent > 0 && (
            <circle
              className="ds-chat__usage-fill"
              cx="10"
              cy="10"
              r="8"
              pathLength="100"
              strokeDasharray={`${percent} 100`}
            />
          )}
        </svg>
      </button>
      <span id={id} className="ds-visually-hidden">
        {total}
        {warning && ` · ${nearLabel}`}
      </span>
      <div
        id={`${id}-details`}
        className="ds-chat__usage-details"
        role={pinned ? 'group' : 'tooltip'}
        aria-label={pinned ? label : undefined}
      >
        <strong>{total}</strong>
        <dl>
          {details.map(({ label: term, value: count }) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{count}</dd>
            </div>
          ))}
        </dl>
        {note && <p>{note}</p>}
      </div>
    </div>
  );
}
