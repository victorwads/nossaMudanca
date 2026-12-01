import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Icon } from '../typography/Icon';
import './progressRings.css';

export interface ProgressRingItem {
  to: string;
  icon: string;
  label: string;
  count: string;
  value: number;
  max: number;
}

/** Links to work in progress. Counts stay visible where hover is not available. */
export function ProgressRings({ items }: { items: readonly ProgressRingItem[] }) {
  const [dismissed, setDismissed] = useState(false);
  const hasItems = items.length > 0;
  useEffect(() => {
    if (!hasItems) return;
    function hide(event: KeyboardEvent) {
      if (event.key === 'Escape') setDismissed(true);
    }
    window.addEventListener('keydown', hide);
    return () => window.removeEventListener('keydown', hide);
  }, [hasItems]);
  if (!hasItems) return null;
  return (
    <div className="ds-progress-rings" data-tooltip-dismissed={dismissed || undefined}>
      {items.map(({ to, icon, label, count, value, max }) => {
        const percent = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
        return (
          <Link
            className="ds-progress-ring"
            key={to}
            to={to}
            aria-label={`${label}: ${count}`}
            onFocus={() => setDismissed(false)}
            onPointerEnter={() => setDismissed(false)}
          >
            <span className="ds-progress-ring__mark" aria-hidden="true">
              <svg className="ds-progress-ring__meter" viewBox="0 0 32 32" fill="none">
                <circle className="ds-progress-ring__track" cx="16" cy="16" r="14" />
                {percent > 0 && (
                  <circle
                    className="ds-progress-ring__value"
                    cx="16"
                    cy="16"
                    r="14"
                    pathLength="100"
                    strokeDasharray={`${percent} 100`}
                  />
                )}
              </svg>
              <Icon name={icon} size={16} />
            </span>
            <span className="ds-progress-ring__count" aria-hidden="true">
              <strong>{label}</strong>
              <span>{count}</span>
            </span>
            <span className="ds-progress-ring__tooltip" aria-hidden="true">
              <strong>{label}</strong> · {count}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
