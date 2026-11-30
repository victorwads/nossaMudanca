import type { ReactNode } from 'react';
import { Link } from 'react-router';

type Gap = 1 | 2 | 3 | 4;

export interface ScreenProps {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: { to: string; label: string };
  actions?: ReactNode;
  children: ReactNode;
}

/** Conteúdo de uma tela dentro do shell persistente (o shell possui cabeçalho e navegação). */
export function Screen({ title, subtitle, back, actions, children }: ScreenProps) {
  return (
    <main className="ds-screen">
      {back && (
        <Link className="ds-back" to={back.to}>
          ← {back.label}
        </Link>
      )}
      <header className="ds-screen__header">
        <div className="ds-screen__heading">
          <h1 className="ds-title ds-title--1">{title}</h1>
          {subtitle && <p className="ds-text ds-text--muted">{subtitle}</p>}
        </div>
        {actions && <div className="ds-screen__actions">{actions}</div>}
      </header>
      {children}
    </main>
  );
}

export interface AppFrameProps {
  header: ReactNode;
  navigation?: ReactNode;
  children: ReactNode;
}

/** Estrutura persistente da aplicação: cabeçalho, conteúdo e navegação inferior. */
export function AppFrame({ header, navigation, children }: AppFrameProps) {
  return (
    <div className="ds-frame">
      {header}
      <div className="ds-frame__content">{children}</div>
      {navigation}
    </div>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return <div className="ds-card">{children}</div>;
}

/** Seção com título; `actions` fica à direita na mesma linha, sem quebrar. */
export function Section({
  title,
  actions,
  children,
}: {
  title: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="ds-section">
      <div className="ds-section__header">
        <h2 className="ds-title ds-title--2">{title}</h2>
        {actions ? <div className="ds-section__actions">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

export interface CollapsibleProps {
  title: ReactNode;
  /** Resumo curto ao lado do título (ex.: estado atual), visível mesmo fechado. */
  summary?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}

/** Seção recolhível (details/summary nativo: teclado e leitores de tela sem script). */
export function Collapsible({ title, summary, defaultOpen = false, children }: CollapsibleProps) {
  return (
    <details className="ds-collapsible" open={defaultOpen}>
      <summary className="ds-collapsible__summary">
        <span className="ds-collapsible__heading">
          <span className="ds-title ds-title--2">{title}</span>
          {summary ? <span className="ds-collapsible__hint">{summary}</span> : null}
        </span>
        <span className="ds-collapsible__chevron" aria-hidden="true">
          ›
        </span>
      </summary>
      <div className="ds-collapsible__content">{children}</div>
    </details>
  );
}

export function Stack({ gap = 3, children }: { gap?: Gap; children: ReactNode }) {
  return <div className={`ds-stack ds-gap-${gap}`}>{children}</div>;
}

export interface RowProps {
  gap?: Gap;
  justify?: 'start' | 'between' | 'end';
  wrap?: boolean;
  children: ReactNode;
}

export function Row({ gap = 2, justify = 'start', wrap = true, children }: RowProps) {
  const className = [
    'ds-row',
    `ds-gap-${gap}`,
    justify !== 'start' ? `ds-row--${justify}` : '',
    wrap ? '' : 'ds-row--nowrap',
  ]
    .filter(Boolean)
    .join(' ');
  return <div className={className}>{children}</div>;
}
