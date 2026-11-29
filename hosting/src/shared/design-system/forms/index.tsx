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

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProps {
  label: string;
  value: string;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
}

export function SelectField({ label, value, options, onChange }: SelectFieldProps) {
  const id = useId();
  return (
    <div className="ds-field">
      <label className="ds-field__label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="ds-input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export interface RangeFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** Valor formatado exibido ao lado do rótulo (já traduzido). */
  valueText: string;
  onChange: (value: number) => void;
  disabled?: boolean;
}

/** Controle deslizante numérico com o valor atual visível. */
export function RangeField(props: RangeFieldProps) {
  const id = useId();
  const { label, value, min, max, step = 1, valueText, onChange, disabled } = props;
  return (
    <div className="ds-field">
      <label className="ds-field__label" htmlFor={id}>
        {label} <output htmlFor={id}>{valueText}</output>
      </label>
      <input
        id={id}
        className="ds-range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={valueText}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

export interface CheckboxFieldProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  description?: string;
}

export function CheckboxField({ label, checked, onChange, description }: CheckboxFieldProps) {
  return (
    <label className="ds-checkbox">
      <input
        type="checkbox"
        className="ds-checkbox__input"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="ds-checkbox__body">
        <span className="ds-checkbox__label">{label}</span>
        {description && <span className="ds-checkbox__description">{description}</span>}
      </span>
    </label>
  );
}

export interface FileButtonProps {
  /** Texto do botão (já traduzido). */
  children: ReactNode;
  /** Tipos aceitos, ex.: "application/json,.json". */
  accept?: string;
  onSelect: (file: File) => void;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
}

/** Botão que abre o seletor de arquivos e entrega um arquivo; escolher o mesmo arquivo de novo funciona. */
export function FileButton({
  children,
  accept,
  onSelect,
  variant = 'secondary',
  disabled,
}: FileButtonProps) {
  return (
    <label
      className={[
        'ds-button ds-button--block ds-file',
        'ds-button--' + variant,
        disabled ? 'ds-button--disabled' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <input
        type="file"
        className="ds-visually-hidden"
        accept={accept}
        disabled={disabled}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onSelect(file);
        }}
      />
      {children}
    </label>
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
