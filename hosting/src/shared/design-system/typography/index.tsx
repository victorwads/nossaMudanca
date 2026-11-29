import type { ReactNode } from 'react';

export function Title({ level = 2, children }: { level?: 1 | 2 | 3; children: ReactNode }) {
  const className = `ds-title ds-title--${level}`;
  if (level === 1) return <h1 className={className}>{children}</h1>;
  if (level === 2) return <h2 className={className}>{children}</h2>;
  return <h3 className={className}>{children}</h3>;
}

export type TextVariant = 'body' | 'muted' | 'small' | 'strong';

export function Text({
  variant = 'body',
  children,
}: {
  variant?: TextVariant;
  children: ReactNode;
}) {
  const modifier = variant === 'body' ? '' : ` ds-text--${variant}`;
  return <p className={`ds-text${modifier}`}>{children}</p>;
}

/** Identificadores técnicos, como o código de uma caixa. */
export function Code({ children }: { children: ReactNode }) {
  return <span className="ds-code">{children}</span>;
}
