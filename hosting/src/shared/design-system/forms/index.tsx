import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type ReactNode,
  type SubmitEvent,
} from 'react';
import { Button } from '../buttons';
import { Row } from '../containers';
import { droppedFiles } from './fileDrop';
import './fileButton.css';
import './range.css';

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
  type?: 'text' | 'number' | 'search' | 'datetime-local' | 'color' | 'password';
  inputMode?: 'text' | 'numeric' | 'decimal' | 'search';
  error?: string | null;
  hint?: ReactNode;
  labelAction?: ReactNode;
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
    hint,
    labelAction,
    autoFocus,
    compact,
    focusToken,
  } = props;

  useEffect(() => {
    if (focusToken) inputRef.current?.focus();
  }, [focusToken]);

  return (
    <div className={compact ? 'ds-field ds-field--compact' : 'ds-field'}>
      {labelAction ? (
        <div className="ds-field__label-actions">
          <label className="ds-field__label" htmlFor={id}>
            {label}
          </label>
          {labelAction}
        </div>
      ) : (
        <label className="ds-field__label" htmlFor={id}>
          {label}
        </label>
      )}
      <input
        id={id}
        ref={inputRef}
        className="ds-input"
        autoComplete={type === 'password' ? 'new-password' : undefined}
        type={type}
        inputMode={inputMode}
        value={value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        data-sheet-autofocus={autoFocus}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') ||
          undefined
        }
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
      />
      {hint && (
        <span id={`${id}-hint`} className={typeof hint === 'string' ? 'ds-field__help' : undefined}>
          {hint}
        </span>
      )}
      {error && (
        <span className="ds-field__hint" id={`${id}-error`}>
          {error}
        </span>
      )}
    </div>
  );
}

/** Campo decimal de medida: mantém vírgulas e entradas parciais para validação pelo formulário. */
export function MeasureInput({
  unit,
  ...props
}: Omit<TextFieldProps, 'type' | 'inputMode'> & { unit?: 'cm' | 'm' }) {
  return (
    <TextField
      {...props}
      label={unit ? `${props.label} (${unit})` : props.label}
      inputMode="decimal"
    />
  );
}

export interface DimensionField {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/** Três medidas lado a lado; a validação e o commit pertencem ao formulário. */
export function DimensionsInput({
  fields,
  onBlur,
}: {
  fields: readonly [DimensionField, DimensionField, DimensionField];
  onBlur?: () => void;
}) {
  return (
    <Row gap={2} wrap={false}>
      {fields.map((field) => (
        <MeasureInput key={field.label} {...field} {...(onBlur ? { onBlur } : {})} />
      ))}
    </Row>
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProps {
  disabled?: boolean;
  /** Limita a largura em telas largas (seletor curto, como um mês). */
  short?: boolean;
  label: string;
  value: string;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
}

export function SelectField({
  label,
  value,
  options,
  onChange,
  disabled,
  short,
}: SelectFieldProps) {
  const id = useId();
  return (
    <div className={short ? 'ds-field ds-field--short' : 'ds-field'}>
      <label className="ds-field__label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        disabled={disabled}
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
  /** Valor atual formatado (ex.: 1,3×). */
  valueText: string;
  /** Valor por extenso para leitores de tela, quando o visual usa símbolos. */
  accessibleValueText?: string;
  scale?: { minLabel: string; maxLabel: string };
  description?: string;
  reset?: { label: string; value: number };
  onChange: (value: number) => void;
  disabled?: boolean;
}

/** Controle deslizante nativo, com valor explícito e área de toque ampla. */
export function RangeField({
  label,
  value,
  min,
  max,
  step = 1,
  valueText,
  accessibleValueText,
  scale,
  description,
  reset,
  onChange,
  disabled,
}: RangeFieldProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const canReset = !!reset && value !== reset.value && !disabled;
  const fraction = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
  return (
    <div className="ds-field ds-range-field">
      <div className="ds-range-field__heading">
        <label className="ds-field__label" htmlFor={id}>
          {label}
        </label>
        <span className="ds-range-field__value" aria-hidden="true">
          {valueText}
        </span>
      </div>
      <input
        ref={inputRef}
        id={id}
        className="ds-range"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={accessibleValueText ?? valueText}
        aria-describedby={description ? `${id}-description` : undefined}
        style={{ '--ds-range-fraction': fraction } as CSSProperties}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
      {scale && (
        <div className="ds-range-field__scale" aria-hidden="true">
          <span>{scale.minLabel}</span>
          <span>{scale.maxLabel}</span>
        </div>
      )}
      {(description !== undefined || reset !== undefined) && (
        <div className="ds-range-field__footer">
          {description && <span id={`${id}-description`}>{description}</span>}
          {reset && (
            <Button
              variant="subtle"
              size="small"
              disabled={!canReset}
              onClick={() => {
                onChange(reset.value);
                inputRef.current?.focus();
              }}
            >
              {reset.label}
            </Button>
          )}
        </div>
      )}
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

export interface SwitchFieldProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  description?: string;
  disabled?: boolean;
}

/** Interruptor liga/desliga de uma preferência (efeito imediato, diferente de marcar item). */
export function SwitchField({ label, checked, onChange, description, disabled }: SwitchFieldProps) {
  const id = useId();
  return (
    <div className={disabled ? 'ds-switch ds-switch--disabled' : 'ds-switch'}>
      <span className="ds-switch__body">
        <label className="ds-switch__label" htmlFor={id}>
          {label}
        </label>
        {description && (
          <span id={`${id}-hint`} className="ds-switch__description">
            {description}
          </span>
        )}
      </span>
      <button
        id={id}
        type="button"
        role="switch"
        aria-describedby={description ? `${id}-hint` : undefined}
        aria-checked={checked}
        disabled={disabled}
        className={checked ? 'ds-switch__track ds-switch__track--on' : 'ds-switch__track'}
        onClick={() => {
          onChange(!checked);
        }}
      >
        <span className="ds-switch__thumb" aria-hidden="true" />
      </button>
    </div>
  );
}

export interface FilterChip {
  id: string;
  label: string;
  pressed: boolean;
  onToggle: (pressed: boolean) => void;
}

/** Filtros combináveis da lista: cada chip liga/desliga um recorte e mostra o estado com ✓ e cor. */
export function FilterChips({ label, items }: { label: string; items: readonly FilterChip[] }) {
  return (
    <div className="ds-chips" role="group" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-pressed={item.pressed}
          className={item.pressed ? 'ds-chip ds-chip--on' : 'ds-chip'}
          onClick={() => {
            item.onToggle(!item.pressed);
          }}
        >
          <span className="ds-chip__check" aria-hidden="true">
            ✓
          </span>
          {item.label}
        </button>
      ))}
    </div>
  );
}

export interface CycleChip {
  id: string;
  /** Rótulo visível do estado atual (ou o nome do filtro quando desligado). */
  label: string;
  /** Nome acessível com o estado atual, ex.: "Filtro Situação: Fechadas". */
  ariaLabel: string;
  /** Ativo em qualquer estado diferente de desligado. */
  active: boolean;
  /** Posição no ciclo: 0 = desligado, 1 = primeiro estado, 2 = segundo… */
  step: number;
  /** Quantos estados ligados existem (o ciclo tem steps + 1 posições). */
  steps: number;
  onCycle: () => void;
}

/**
 * Filtros de vários estados: cada clique avança desligado → A → B → desligado. Desligado mostra o nome
 * do filtro, tracejado e apagado; ligado mostra ✓ e o estado em destaque. Os pontos à direita indicam a
 * posição no ciclo sem depender de cor ou idioma.
 */
export function CycleChips({ label, items }: { label: string; items: readonly CycleChip[] }) {
  return (
    <div className="ds-chips" role="group" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-label={item.ariaLabel}
          className={item.active ? 'ds-chip ds-chip--cycle ds-chip--on' : 'ds-chip ds-chip--cycle'}
          onClick={item.onCycle}
        >
          {item.active && (
            <span className="ds-chip__check" aria-hidden="true">
              ✓
            </span>
          )}
          {item.label}
          <span className="ds-chip__steps" aria-hidden="true">
            {Array.from({ length: item.steps }, (_, index) => (
              <span
                key={index}
                className={
                  index + 1 === item.step ? 'ds-chip__dot ds-chip__dot--on' : 'ds-chip__dot'
                }
              />
            ))}
          </span>
        </button>
      ))}
    </div>
  );
}

export type FileButtonProps = {
  /** Texto do botão (já traduzido). */
  children: ReactNode;
  /** Tipos aceitos, ex.: "application/json,.json". */
  accept?: string;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
} & (
  | { multiple?: false; directory?: never; drop?: never; onSelect: (file: File) => void }
  | {
      multiple: true;
      directory?: boolean;
      drop?: { label: string; onError: () => void };
      onSelect: (files: File[]) => void;
    }
);

/** Escolhe arquivos ou uma pasta; a área de drop opcional também percorre subpastas. */
export function FileButton(props: FileButtonProps) {
  const { children, accept, variant = 'secondary', disabled, drop, directory } = props;
  const [dragging, setDragging] = useState(false);
  const [reading, setReading] = useState(false);
  const blocked = disabled === true || reading;

  async function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    if (blocked || !props.multiple || !drop) return;
    setReading(true);
    try {
      props.onSelect(await droppedFiles(event.dataTransfer));
    } catch {
      drop.onError();
    } finally {
      setReading(false);
    }
  }

  return (
    <label
      className={[
        'ds-button ds-button--block ds-file',
        'ds-button--' + variant,
        blocked ? 'ds-button--disabled' : '',
        drop ? 'ds-file--drop' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      data-dragging={dragging ? '' : undefined}
      onDragOver={
        drop
          ? (event) => {
              if (!event.dataTransfer.types.includes('Files')) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = blocked ? 'none' : 'copy';
              setDragging(!blocked);
            }
          : undefined
      }
      onDragLeave={
        drop
          ? (event) => {
              if (
                !(event.relatedTarget instanceof Node) ||
                !event.currentTarget.contains(event.relatedTarget)
              )
                setDragging(false);
            }
          : undefined
      }
      onDrop={drop ? (event) => void handleDrop(event) : undefined}
    >
      <input
        type="file"
        className="ds-visually-hidden"
        accept={accept}
        disabled={blocked}
        multiple={props.multiple}
        {...(directory ? { webkitdirectory: '' } : {})}
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = '';
          if (props.multiple && files.length) props.onSelect(files);
          else if (!props.multiple && files[0]) props.onSelect(files[0]);
        }}
      />
      {children}
      {drop && <span className="ds-file__drop-hint">{drop.label}</span>}
    </label>
  );
}

export interface QuantityStepperProps {
  value: number;
  onDecrease: () => void;
  onIncrease: () => void;
  decreaseLabel: string;
  increaseLabel: string;
  /** Desabilita "−" (ex.: já no mínimo permitido). */
  decreaseDisabled?: boolean;
  /** Desabilita "+" (ex.: já no máximo). */
  increaseDisabled?: boolean;
}

export function QuantityStepper(props: QuantityStepperProps) {
  return (
    <div className="ds-stepper">
      <Button
        variant="ghost"
        size="icon"
        onClick={props.onDecrease}
        disabled={props.decreaseDisabled ?? false}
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
        disabled={props.increaseDisabled ?? false}
        accessibleLabel={props.increaseLabel}
      >
        +
      </Button>
    </div>
  );
}

const TOGGLE_CHECK = 'M7.5 12.5l3 3 6-6.5';

export interface IconToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Rótulo quando marcado (ex.: "Caixa fechada"). */
  checkedLabel: string;
  /** Rótulo quando desmarcado (ex.: "Caixa aberta"). */
  uncheckedLabel: string;
  /** Texto auxiliar abaixo do rótulo (ex.: data). */
  description?: string | null;
}

/** Alternância compacta com ícone de check: contorno cinza (desmarcado) ou verde preenchido. */
export function IconToggle({
  checked,
  onChange,
  checkedLabel,
  uncheckedLabel,
  description,
}: IconToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={checked ? 'ds-icon-toggle ds-icon-toggle--on' : 'ds-icon-toggle'}
      onClick={() => {
        onChange(!checked);
      }}
    >
      <svg
        className="ds-icon-toggle__icon"
        viewBox="0 0 24 24"
        width="28"
        height="28"
        aria-hidden="true"
        focusable="false"
      >
        <circle
          cx="12"
          cy="12"
          r="10"
          fill={checked ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d={TOGGLE_CHECK}
          fill="none"
          stroke={checked ? '#fff' : 'currentColor'}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="ds-icon-toggle__body">
        <span className="ds-icon-toggle__label">{checked ? checkedLabel : uncheckedLabel}</span>
        {description ? <span className="ds-icon-toggle__description">{description}</span> : null}
      </span>
    </button>
  );
}
