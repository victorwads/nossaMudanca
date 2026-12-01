import { useState } from 'react';
import { Link } from 'react-router';
import { Button, ButtonLink } from '../buttons';
import './failureDetails.css';

export interface FailureItem {
  id: string;
  /** What failed (e.g. "Photo 3 in CX-001"). */
  title: string;
  /** Why it failed, already in the user's language. */
  reason: string;
  /** Where to look at it (e.g. the conversation that ran the work). */
  to?: string;
}

export interface FailureDetailsProps {
  summary: string;
  /** Extra lines under the summary (retry schedule, exhausted attempts…). */
  hints?: readonly string[];
  detailsTitle: string;
  items: readonly FailureItem[];
  /** Required on purpose: no queue can show failures without a way to retry or clear them. */
  onRetry: () => void;
  onClear: () => void;
  retryLabel: string;
  clearLabel: string;
  retryDisabled?: boolean;
  /** Optional shortcut beside the buttons (e.g. open the review conversation). */
  link?: { to: string; label: string };
}

/** Up to this many failures the reasons are visible without opening the details. */
const OPEN_BY_DEFAULT = 3;

/**
 * One failure block for every background queue: summary, reason per failure, retry and clear.
 * A single warning surface holds everything so the message and its actions read as one unit.
 */
export function FailureDetails({
  summary,
  hints = [],
  detailsTitle,
  items,
  onRetry,
  onClear,
  retryLabel,
  clearLabel,
  retryDisabled = false,
  link,
}: FailureDetailsProps) {
  const [open] = useState(() => items.length <= OPEN_BY_DEFAULT);
  return (
    <section className="ds-failure" aria-label={summary}>
      <div className="ds-failure__message" role="status">
        <strong className="ds-failure__summary">{summary}</strong>
        {hints.map((hint) => (
          <span key={hint} className="ds-failure__hint">
            {hint}
          </span>
        ))}
      </div>
      {items.length > 0 && (
        <details className="ds-failure__details" open={open}>
          <summary className="ds-failure__toggle">
            <span>
              {detailsTitle} ({items.length})
            </span>
            <span className="ds-failure__chevron" aria-hidden="true">
              ›
            </span>
          </summary>
          <ul className="ds-failure__list" aria-label={detailsTitle}>
            {items.map(({ id, title, reason, to }) => {
              const body = (
                <>
                  <span className="ds-failure__text">
                    <span className="ds-failure__title">{title}</span>
                    <span className="ds-failure__reason">{reason}</span>
                  </span>
                  {to && (
                    <span className="ds-failure__chevron" aria-hidden="true">
                      ›
                    </span>
                  )}
                </>
              );
              return (
                <li key={id}>
                  {to ? (
                    <Link className="ds-failure__item ds-failure__item--link" to={to}>
                      {body}
                    </Link>
                  ) : (
                    <div className="ds-failure__item">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </details>
      )}
      <div className="ds-failure__actions">
        <Button variant="secondary" disabled={retryDisabled} onClick={onRetry}>
          {retryLabel}
        </Button>
        <Button variant="ghost" onClick={onClear}>
          {clearLabel}
        </Button>
        {link && (
          <span className="ds-failure__link">
            <ButtonLink to={link.to} variant="ghost">
              {link.label}
            </ButtonLink>
          </span>
        )}
      </div>
    </section>
  );
}
