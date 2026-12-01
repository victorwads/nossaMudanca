import type { ReactNode, Ref } from 'react';
import { ElapsedTime } from '../feedback/ElapsedTime';
import { FRAGILE_GLASS_PATHS } from './fragileGlass';

export { Icon } from './Icon';
export { FRAGILE_GLASS_PATHS } from './fragileGlass';

export function Title({
  level = 2,
  children,
  focusRef,
  id,
}: {
  level?: 1 | 2 | 3;
  children: ReactNode;
  focusRef?: Ref<HTMLHeadingElement>;
  id?: string;
}) {
  const Heading = level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3';
  return (
    <Heading
      className={`ds-title ds-title--${level}`}
      id={id}
      ref={focusRef}
      tabIndex={focusRef ? -1 : undefined}
    >
      {children}
    </Heading>
  );
}

export type TextVariant = 'body' | 'muted' | 'small' | 'strong';

export function Text({
  variant = 'body',
  live = false,
  children,
}: {
  variant?: TextVariant;
  live?: boolean;
  children: ReactNode;
}) {
  const modifier = variant === 'body' ? '' : ` ds-text--${variant}`;
  return (
    <p className={`ds-text${modifier}`} role={live ? 'status' : undefined}>
      {children}
    </p>
  );
}

const CHECK_PATH = 'M7.5 12.5l3 3 6-6.5';
const CLOCK_HANDS = 'M12 7.5V12l3 2';
const TAG_BODY = 'M3 3h8l10 10-8 8L3 11z';

const EMPTY_BOX_BODY = 'M4 10h16v9.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V10z';
const EMPTY_BOX_FLAPS = 'M4 10L2 6.5h7.5L12 10M20 10l2-3.5h-7.5L12 10';

export type StatusMarkTone =
  'fragile' | 'success' | 'pending' | 'empty' | 'car' | 'internal' | 'labeled';
/** Carro (caixa que vai no carro, código CR). */
const CAR_BODY = 'M3 16.5V13l2-4.5h14L21 13v3.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 13h18';
/** Caixa pequena dentro de uma maior (caixa interna, código CI). */
const INNER_BOX_OUTER = 'M3 5h18v15H3z';
const INNER_BOX_INNER = 'M8 11h8v6H8z';

/** Taça de frágil em SVG; a trinca usa `crackColor` (cor do fundo). */
export function FragileGlassIcon({
  size = 18,
  crackColor = '#fff',
}: {
  size?: number | string;
  crackColor?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <path d={FRAGILE_GLASS_PATHS.glass} fill="currentColor" />
      <path
        d={FRAGILE_GLASS_PATHS.crack}
        fill="none"
        style={{ stroke: crackColor }}
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Ícone de status com texto acessível: taça em tom de alerta (fragile), check verde (success),
 * relógio discreto (pending), caixa aberta vazia em cinza (empty), carro (car: vai no carro) ou
 * caixa dentro de caixa (internal: caixa interna).
 */
export function StatusMark({ tone, label }: { tone: StatusMarkTone; label: string }) {
  return (
    <span
      className={`ds-status-mark ds-status-mark--${tone}`}
      role="img"
      aria-label={label}
      title={label}
    >
      {tone === 'fragile' ? (
        <FragileGlassIcon crackColor="var(--ds-color-surface)" />
      ) : (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
          {tone === 'success' ? (
            <>
              <circle cx="12" cy="12" r="10" fill="currentColor" />
              <path
                d={CHECK_PATH}
                fill="none"
                stroke="#fff"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          ) : tone === 'car' ? (
            <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
              <path d={CAR_BODY} />
              <circle cx="7.5" cy="17.5" r="1.8" fill="currentColor" />
              <circle cx="16.5" cy="17.5" r="1.8" fill="currentColor" />
            </g>
          ) : tone === 'internal' ? (
            <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
              <path d={INNER_BOX_OUTER} strokeDasharray="3 2" />
              <path d={INNER_BOX_INNER} fill="currentColor" fillOpacity="0.25" />
            </g>
          ) : tone === 'labeled' ? (
            <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
              <path d={TAG_BODY} />
              <circle cx="7.5" cy="7.5" r="1" fill="currentColor" stroke="none" />
            </g>
          ) : tone === 'empty' ? (
            <g
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={EMPTY_BOX_BODY} />
              <path d={EMPTY_BOX_FLAPS} />
            </g>
          ) : (
            <>
              <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
              <path
                d={CLOCK_HANDS}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </>
          )}
        </svg>
      )}
    </span>
  );
}

/** Ícone de status com texto curto e discreto ao lado (ex.: ✓ Fechada). */
export function StatusNote({
  tone,
  label,
  text,
}: {
  tone: StatusMarkTone;
  /** Rótulo acessível completo do ícone. */
  label: string;
  /** Texto curto visível (decorativo para leitores de tela). */
  text: string;
}) {
  return (
    <span className="ds-closed-note">
      <StatusMark tone={tone} label={label} />
      <span className="ds-closed-note__text" aria-hidden="true">
        {text}
      </span>
    </span>
  );
}

export interface CodeTitleMark {
  tone: StatusMarkTone;
  label: string;
  /** Tempo decorrido mostrado ao lado do ícone (ex.: desde a última mudança). */
  elapsedSince?: string | null;
  /** Texto curto visível e apagado ao lado do ícone (o rótulo acessível continua em `label`). */
  caption?: string | null;
}

/** Título de algo identificado por código: o código em destaque e o nome (se houver) mais claro. */
export function CodeTitle({
  code,
  name,
  marks,
}: {
  code: string;
  name?: string | null;
  /** Ícones de status ao lado do nome (ex.: caixa fechada, revisão pendente). */
  marks?: readonly CodeTitleMark[];
}) {
  return (
    <span className="ds-code-title">
      {/* O texto quebra em linhas; os ícones ficam num bloco que não encolhe nem some. */}
      <span className="ds-code-title__text">
        <Code>{code}</Code>
        {name ? <span className="ds-code-title__name"> - {name}</span> : null}
      </span>
      {marks?.length ? (
        <span className="ds-code-title__marks">
          {marks.map((mark) => (
            <span key={mark.tone} className="ds-code-title__mark">
              <StatusMark tone={mark.tone} label={mark.label} />
              {mark.caption ? (
                <span className="ds-status-caption" aria-hidden="true">
                  {mark.caption}
                </span>
              ) : null}
              {mark.elapsedSince ? <ElapsedTime since={mark.elapsedSince} /> : null}
            </span>
          ))}
        </span>
      ) : null}
    </span>
  );
}

/** Identificadores técnicos, como o código de uma caixa. */
export function Code({ children, wrap = false }: { children: ReactNode; wrap?: boolean }) {
  return <span className={wrap ? 'ds-code ds-code--wrap' : 'ds-code'}>{children}</span>;
}
