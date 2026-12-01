import type { ReactNode } from 'react';
import { Link } from 'react-router';

export { ElapsedTime, type ElapsedTimeProps } from './ElapsedTime';
export { FailureDetails, type FailureDetailsProps, type FailureItem } from './FailureDetails';
export {
  ProgressRings,
  type ProgressRingItem,
  type ProgressRingPopover,
  type ProgressRingRow,
} from './ProgressRings';

export function Loading({ label }: { label: string }) {
  return (
    <div className="ds-loading" role="status">
      <span className="ds-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export interface EmptyStateProps {
  icon?: ReactNode;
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

export interface ProgressBarProps {
  /** Nome acessível (ex.: "Indexação"). */
  label: string;
  value: number;
  max: number;
  /** Texto visível sob a barra (ex.: "12 de 40 itens"). */
  valueText?: string;
}

/** Barra de progresso determinada. */
export function ProgressBar({ label, value, max, valueText }: ProgressBarProps) {
  const safeMax = max > 0 ? max : 1;
  return (
    <div className="ds-progress">
      <progress
        className="ds-progress__bar"
        aria-label={label}
        aria-valuetext={valueText}
        value={Math.min(value, safeMax)}
        max={safeMax}
      />
      {valueText ? <span className="ds-progress__text">{valueText}</span> : null}
    </div>
  );
}

export type BannerTone = 'error' | 'info' | 'warning';

export function Banner({
  tone = 'info',
  action,
  children,
}: {
  tone?: BannerTone;
  /** Próxima ação do aviso (ex.: botão "Reabrir"), alinhada à direita e abaixo do texto quando falta largura. */
  action?: ReactNode;
  children: ReactNode;
}) {
  const className = `ds-banner ds-banner--${tone}${action ? ' ds-banner--with-action' : ''}`;
  return (
    <div className={className} role={tone === 'error' ? 'alert' : 'status'}>
      {action ? (
        <>
          <span className="ds-banner__text">{children}</span>
          <span className="ds-banner__action">{action}</span>
        </>
      ) : (
        children
      )}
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

/** Badge clicável que navega (ex.: "dentro de CX-001" leva à caixa mãe). */
export function BadgeLink({
  to,
  tone = 'primary',
  children,
}: {
  to: string;
  tone?: 'primary' | 'neutral';
  children: ReactNode;
}) {
  const className = tone === 'primary' ? 'ds-badge' : 'ds-badge ds-badge--neutral';
  return (
    <Link className={className + ' ds-badge--link'} to={to}>
      {children}
    </Link>
  );
}
