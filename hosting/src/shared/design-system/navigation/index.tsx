import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router';

export interface NavItem {
  id: string;
  to: string;
  label: string;
  icon: string;
  /** Ativo somente na rota exata (ex.: início). */
  end?: boolean;
}

export function TopBar({
  brand,
  homeTo,
  trailing,
}: {
  brand: string;
  homeTo: string;
  trailing?: ReactNode;
}) {
  return (
    <header className="ds-topbar">
      <Link className="ds-topbar__brand" to={homeTo}>
        {brand}
      </Link>
      {trailing && <div className="ds-topbar__trailing">{trailing}</div>}
    </header>
  );
}

export function BottomNav({ items, label }: { items: readonly NavItem[]; label: string }) {
  return (
    <nav className="ds-nav" aria-label={label}>
      {items.map((item) => (
        <NavLink key={item.id} className="ds-nav__link" to={item.to} end={item.end ?? false}>
          <span className="ds-nav__icon" aria-hidden="true">
            {item.icon}
          </span>
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

export interface PhaseTileItem {
  id: string;
  step: number;
  title: string;
  description: string;
  to: string;
  available: boolean;
}

export function PhaseTiles({
  items,
  unavailableLabel,
}: {
  items: readonly PhaseTileItem[];
  unavailableLabel: string;
}) {
  return (
    <div className="ds-tiles">
      {items.map((item) => (
        <Link
          key={item.id}
          className={item.available ? 'ds-tile' : 'ds-tile ds-tile--disabled'}
          to={item.to}
          aria-disabled={!item.available || undefined}
          tabIndex={item.available ? undefined : -1}
        >
          <span className="ds-tile__step" aria-hidden="true">
            {item.step}
          </span>
          <span className="ds-tile__body">
            <span className="ds-tile__title">{item.title}</span>
            <span className="ds-tile__description">{item.description}</span>
          </span>
          {!item.available && (
            <span className="ds-badge ds-badge--neutral">{unavailableLabel}</span>
          )}
        </Link>
      ))}
    </div>
  );
}

export interface TabItem {
  id: string;
  to: string;
  label: string;
  /** Ativo somente na rota exata (por padrão, também nas sub-rotas). */
  end?: boolean;
}

/** Abas de telas navegáveis: cada aba é uma rota, e a URL indica a aba ativa. */
export function TabBar({ items, label }: { items: readonly TabItem[]; label: string }) {
  return (
    <nav className="ds-tabs" aria-label={label}>
      {items.map((item) => (
        <NavLink key={item.id} className="ds-tabs__tab" to={item.to} end={item.end ?? false}>
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}
