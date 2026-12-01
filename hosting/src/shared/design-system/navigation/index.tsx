import { Fragment, useId, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router';

export interface NavItem {
  id: string;
  to: string;
  label: string;
  icon: string;
  /** Ativo somente na rota exata (ex.: início). */
  end?: boolean;
  activeRoot?: string;
  attentionLabel?: string;
}

export function TopBar({
  brand,
  homeTo,
  trailing,
  activity,
  account,
}: {
  brand: string;
  homeTo: string;
  trailing?: ReactNode;
  activity?: ReactNode;
  account?: ReactNode;
}) {
  return (
    <header className="ds-topbar">
      <Link className="ds-topbar__brand" to={homeTo}>
        {brand}
      </Link>
      {trailing && <div className="ds-topbar__trailing">{trailing}</div>}
      {account && <div className="ds-topbar__account">{account}</div>}
      {activity}
    </header>
  );
}

/** Barra inferior no mobile, navegação lateral no desktop (mesmos links). */
export function AppNavigation({ items, label }: { items: readonly NavItem[]; label: string }) {
  const { pathname } = useLocation();
  const attentionId = useId();
  return (
    <nav className="ds-nav" aria-label={label}>
      {items.map((item) => (
        <Fragment key={item.id}>
          <NavLink
            className="ds-nav__link"
            to={item.to}
            end={item.end ?? false}
            aria-describedby={item.attentionLabel ? `${attentionId}-${item.id}` : undefined}
            aria-current={
              item.activeRoot &&
              (pathname === item.activeRoot || pathname.startsWith(`${item.activeRoot}/`))
                ? 'page'
                : undefined
            }
          >
            <span className="ds-nav__icon" aria-hidden="true">
              {item.icon}
              {item.attentionLabel && <span className="ds-nav__dot" aria-hidden="true" />}
            </span>
            <span className="ds-nav__label">{item.label}</span>
          </NavLink>
          <span id={`${attentionId}-${item.id}`} role="status" className="ds-visually-hidden">
            {item.attentionLabel && `${item.label}: ${item.attentionLabel}`}
          </span>
        </Fragment>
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
  children,
}: {
  items: readonly PhaseTileItem[];
  unavailableLabel: string;
  children?: ReactNode;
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
      {children}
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

type TabBarProps = {
  label: string;
  orientation?: 'horizontal' | 'vertical-desktop';
  variant?: 'line' | 'segmented';
} & (
  | { items: readonly TabItem[] }
  | { items: readonly { id: string; label: string; selected: boolean; onSelect: () => void }[] }
);

/** Abas de navegação (links) ou de um filtro local (botões). */
export function TabBar({
  items,
  label,
  orientation = 'horizontal',
  variant = 'line',
}: TabBarProps) {
  const className = [
    'ds-tabs',
    orientation === 'vertical-desktop' && 'ds-tabs--vertical-desktop',
    variant === 'segmented' && 'ds-tabs--segmented',
  ]
    .filter(Boolean)
    .join(' ');
  if (items.every((item): item is TabItem => 'to' in item)) {
    return (
      <nav className={className} aria-label={label}>
        {items.map((item) => (
          <NavLink key={item.id} className="ds-tabs__tab" to={item.to} end={item.end ?? false}>
            {item.label}
          </NavLink>
        ))}
      </nav>
    );
  }
  return (
    <div className={className} role="group" aria-label={label}>
      {items.map(
        (item) =>
          'onSelect' in item && (
            <button
              key={item.id}
              className="ds-tabs__tab"
              type="button"
              aria-pressed={item.selected}
              onClick={item.onSelect}
            >
              {item.label}
            </button>
          ),
      )}
    </div>
  );
}
