import type { ReactNode } from 'react';
import { Link } from 'react-router';

/** `subtle`: só texto, sem fundo nem borda, em cor apagada (ações discretas). */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'subtle' | 'danger';
export type ButtonSize = 'small' | 'medium' | 'large' | 'icon';

interface CommonProps {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  /** Texto acessível; obrigatório para botões que mostram apenas um ícone. */
  accessibleLabel?: string;
}

function classes({ variant = 'primary', size = 'medium', block = false }: CommonProps): string {
  return [
    'ds-button',
    `ds-button--${variant}`,
    size !== 'medium' ? `ds-button--${size}` : '',
    block ? 'ds-button--block' : '',
  ]
    .filter(Boolean)
    .join(' ');
}

export interface ButtonProps extends CommonProps {
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  autoFocus?: boolean;
  tooltip?: string;
}

export function Button(props: ButtonProps) {
  const { children, onClick, type = 'button', disabled = false, accessibleLabel } = props;
  return (
    <button
      type={type}
      className={classes(props)}
      onClick={onClick}
      disabled={disabled}
      autoFocus={props.autoFocus}
      data-sheet-autofocus={props.autoFocus}
      title={props.tooltip}
      aria-label={accessibleLabel}
    >
      {children}
    </button>
  );
}

export interface ButtonLinkProps extends CommonProps {
  to: string;
}

export function ButtonLink(props: ButtonLinkProps) {
  return (
    <Link to={props.to} className={classes(props)} aria-label={props.accessibleLabel}>
      {props.children}
    </Link>
  );
}
