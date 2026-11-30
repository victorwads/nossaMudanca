import type { ReactNode } from 'react';
import { Link } from 'react-router';
import './panels.css';

type Gap = 1 | 2 | 3 | 4;

export interface ScreenProps {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: { to: string; label: string };
  actions?: ReactNode;
  children: ReactNode;
  embedded?: boolean;
}

/** Conteúdo de uma tela dentro do shell persistente (o shell possui cabeçalho e navegação). */
export function Screen({ title, subtitle, back, actions, children, embedded }: ScreenProps) {
  const Container = embedded ? 'section' : 'main';
  const Heading = embedded ? 'h2' : 'h1';
  return (
    <Container className="ds-screen">
      {back && (
        <Link className="ds-back" to={back.to}>
          ← {back.label}
        </Link>
      )}
      <header className="ds-screen__header">
        <div className="ds-screen__heading">
          <Heading className="ds-title ds-title--1">{title}</Heading>
          {subtitle && <p className="ds-text ds-text--muted">{subtitle}</p>}
        </div>
        {actions && <div className="ds-screen__actions">{actions}</div>}
      </header>
      {children}
    </Container>
  );
}

export interface AppFrameProps {
  header: ReactNode;
  navigation?: ReactNode;
  children: ReactNode;
}

/** Estrutura persistente: cabeçalho, conteúdo e navegação inferior ou lateral. */
export function AppFrame({ header, navigation, children }: AppFrameProps) {
  return (
    <div className="ds-frame">
      {header}
      {navigation && <div className="ds-frame__navigation">{navigation}</div>}
      <div className="ds-frame__content">{children}</div>
    </div>
  );
}

/** Painéis lado a lado no desktop; no mobile permanecem na ordem de leitura. */
export function SplitLayout({
  variant,
  leading,
  showDetail,
  children,
}: {
  variant: 'master-detail' | 'settings';
  leading: ReactNode;
  /** No master-detail, exibe a seleção no mobile; sem seleção, exibe a lista. */
  showDetail?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`ds-split ds-split--${variant}`} data-detail={showDetail ? '' : undefined}>
      <div className="ds-split__leading">{leading}</div>
      <div className="ds-split__body">{children}</div>
    </div>
  );
}

/** Cena em destaque no desktop; no mobile os controles precedem a cena. */
export function SceneLayout({
  controls,
  scene,
  panel,
}: {
  controls?: ReactNode;
  scene: ReactNode;
  panel: ReactNode;
}) {
  return (
    <div className="ds-scene-layout">
      {controls && <div className="ds-scene-layout__controls">{controls}</div>}
      <div className="ds-scene-layout__stage">{scene}</div>
      {panel && <div className="ds-scene-layout__panel">{panel}</div>}
    </div>
  );
}

/** Equal panels stack on narrow screens without changing reading order. */
export function PanelGrid({ children }: { children: ReactNode }) {
  return <div className="ds-panel-grid">{children}</div>;
}

export function StatStrip({
  items,
  label,
}: {
  items: readonly { label: string; value: string }[];
  label: string;
}) {
  return (
    <dl className="ds-stat-strip" aria-label={label}>
      {items.map((item) => (
        <div key={item.label}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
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
