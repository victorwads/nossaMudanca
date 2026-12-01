import type { ReactNode } from 'react';
import { Link } from 'react-router';

export function List({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul className="ds-list" aria-label={label}>
      {children}
    </ul>
  );
}

export interface ListItemProps {
  title: ReactNode;
  subtitle?: ReactNode;
  wrapText?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  /** Mostra a seta de navegação no fim do item. */
  chevron?: boolean;
  current?: boolean;
  to?: string;
  /** Torna título/subtítulo um botão (ex.: abrir detalhes) sem afetar os controles do fim. */
  onSelect?: () => void;
}

export function ListItem({
  title,
  subtitle,
  wrapText,
  leading,
  trailing,
  chevron = false,
  current = false,
  to,
  onSelect,
}: ListItemProps) {
  const content = (
    <>
      {leading}
      {onSelect ? (
        <button
          type="button"
          className="ds-list-item__select"
          onClick={onSelect}
          aria-current={current ? 'page' : undefined}
        >
          <span className="ds-list-item__title">{title}</span>
          {subtitle && <span className="ds-list-item__subtitle">{subtitle}</span>}
        </button>
      ) : (
        <span className="ds-list-item__body">
          <span className="ds-list-item__title">{title}</span>
          {subtitle && <span className="ds-list-item__subtitle">{subtitle}</span>}
        </span>
      )}
      {(trailing !== undefined || chevron) && (
        <span className="ds-list-item__trailing">
          {trailing}
          {chevron && <span aria-hidden="true">›</span>}
        </span>
      )}
    </>
  );
  return (
    <li data-wrap-text={wrapText || undefined}>
      {to ? (
        <Link
          className="ds-list-item ds-list-item--link"
          to={to}
          aria-current={current ? 'page' : undefined}
        >
          {content}
        </Link>
      ) : (
        <div className="ds-list-item" data-current={current ? '' : undefined}>
          {content}
        </div>
      )}
    </li>
  );
}
