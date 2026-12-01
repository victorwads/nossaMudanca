import type { ReactNode, Ref } from 'react';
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

function classes({
  variant = 'primary',
  size = 'medium',
  block = false,
}: Pick<CommonProps, 'variant' | 'size' | 'block'>): string {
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
  ref?: Ref<HTMLButtonElement>;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  /** Blocks repeated activation while keeping the button in the keyboard focus order. */
  pending?: boolean;
  autoFocus?: boolean;
  tooltip?: string;
}

export function Button({
  ref,
  children,
  onClick,
  type = 'button',
  disabled = false,
  pending = false,
  accessibleLabel,
  autoFocus,
  tooltip,
  ...appearance
}: ButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      className={classes(appearance)}
      onClick={(event) => {
        if (pending) event.preventDefault();
        else onClick?.();
      }}
      disabled={disabled}
      aria-disabled={pending || undefined}
      autoFocus={autoFocus}
      data-sheet-autofocus={autoFocus}
      title={tooltip}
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
