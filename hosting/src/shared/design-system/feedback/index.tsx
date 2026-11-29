import type { ReactNode } from 'react';

export function Loading({ label }: { label: string }) {
  return (
    <div className="ds-loading" role="status">
      <span className="ds-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export interface EmptyStateProps {
  icon?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="ds-empty">
      {icon && (
        <span className="ds-empty__icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <strong>{title}</strong>
      {description && <span>{description}</span>}
      {action}
    </div>
  );
}

export type BannerTone = 'error' | 'info' | 'warning';

export function Banner({ tone = 'info', children }: { tone?: BannerTone; children: ReactNode }) {
  return (
    <div className={`ds-banner ds-banner--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}

export function Badge({
  tone = 'primary',
  children,
}: {
  tone?: 'primary' | 'neutral';
  children: ReactNode;
}) {
  return (
    <span className={tone === 'primary' ? 'ds-badge' : 'ds-badge ds-badge--neutral'}>
      {children}
    </span>
  );
}
