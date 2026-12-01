import { Link } from 'react-router';
import { Icon } from '../typography/Icon';
import './progressRings.css';

export interface ProgressRingItem {
  to: string;
  icon: string;
  label: string;
  value: number;
  max: number;
}

/** Compact navigational meters. The same count is available to hover and keyboard users. */
export function ProgressRings({ items }: { items: readonly ProgressRingItem[] }) {
  if (!items.length) return null;
  return (
    <div className="ds-progress-rings">
      {items.map(({ to, icon, label, value, max }) => {
        const percent = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
        return (
          <Link className="ds-progress-ring" key={to} to={to} aria-label={label}>
            <svg
              aria-hidden="true"
              className="ds-progress-ring__meter"
              viewBox="0 0 28 28"
              fill="none"
            >
              <circle className="ds-progress-ring__track" cx="14" cy="14" r="12" />
              {percent > 0 && (
                <circle
                  className="ds-progress-ring__value"
                  cx="14"
                  cy="14"
                  r="12"
                  pathLength="100"
                  strokeDasharray={`${percent} 100`}
                />
              )}
            </svg>
            <Icon name={icon} size={14} />
            <span className="ds-progress-ring__tooltip" aria-hidden="true">
              {label}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
