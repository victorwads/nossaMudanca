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
  leading?: ReactNode;
  trailing?: ReactNode;
  to?: string;
}

export function ListItem({ title, subtitle, leading, trailing, to }: ListItemProps) {
  const content = (
    <>
      {leading}
      <span className="ds-list-item__body">
        <span className="ds-list-item__title">{title}</span>
        {subtitle && <span className="ds-list-item__subtitle">{subtitle}</span>}
      </span>
      {trailing && <span className="ds-list-item__trailing">{trailing}</span>}
    </>
  );
  return (
    <li>
      {to ? (
        <Link className="ds-list-item ds-list-item--link" to={to}>
          {content}
        </Link>
      ) : (
        <div className="ds-list-item">{content}</div>
      )}
    </li>
  );
}
