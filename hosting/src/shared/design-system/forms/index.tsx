import { useEffect, useId, useRef, type ReactNode, type SubmitEvent } from 'react';
import { Button } from '../buttons';

export function Form({ onSubmit, children }: { onSubmit: () => void; children: ReactNode }) {
  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }
  return (
    <form className="ds-form" onSubmit={handleSubmit} noValidate>
      {children}
    </form>
  );
}

export interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  type?: 'text' | 'number' | 'search' | 'datetime-local';
  inputMode?: 'text' | 'numeric' | 'decimal' | 'search';
  error?: string | null;
  autoFocus?: boolean;
  compact?: boolean;
  /** Quando muda, o campo recebe foco de novo (ex.: após adicionar um item). */
  focusToken?: number;
}

export function TextField(props: TextFieldProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const {
    label,
    value,
    onChange,
    onBlur,
    placeholder,
    type = 'text',
    inputMode,
    error,
    autoFocus,
    compact,
    focusToken,
  } = props;

  useEffect(() => {
    if (focusToken) inputRef.current?.focus();
  }, [focusToken]);

  return (
    <div className={compact ? 'ds-field ds-field--compact' : 'ds-field'}>
      <label className="ds-field__label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        ref={inputRef}
        className="ds-input"
        type={type}
        inputMode={inputMode}
        value={value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        aria-invalid={error ? true : undefined}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
      />
      {error && <span className="ds-field__hint">{error}</span>}
    </div>
  );
}

export interface QuantityStepperProps {
  value: number;
  onDecrease: () => void;
  onIncrease: () => void;
  decreaseLabel: string;
  increaseLabel: string;
}

export function QuantityStepper(props: QuantityStepperProps) {
  return (
    <div className="ds-stepper">
      <Button
        variant="ghost"
        size="icon"
        onClick={props.onDecrease}
        accessibleLabel={props.decreaseLabel}
      >
        −
      </Button>
      <span className="ds-stepper__value" aria-live="polite">
        {props.value}
      </span>
      <Button
        variant="ghost"
        size="icon"
        onClick={props.onIncrease}
        accessibleLabel={props.increaseLabel}
      >
        +
      </Button>
    </div>
  );
}
