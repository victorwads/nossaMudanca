import { useRef, useState, type ReactNode, type PointerEvent } from 'react';
import { ChevronDown, Mic, SlidersHorizontal, Square, Volume2, VolumeX } from 'lucide-react';
import { SelectField, type SelectOption } from '../forms';
import { Sheet } from '../overlays';
import { Text } from '../typography';
import './voice.css';

interface ChatMicrophoneProps {
  label: string;
  active: boolean;
  disabled?: boolean;
  onStart: () => void;
  onRelease: () => void;
  onCancel: () => void;
  onHint: () => void;
}

export function ChatMicrophone({
  label,
  active,
  disabled,
  onStart,
  onRelease,
  onCancel,
  onHint,
}: ChatMicrophoneProps) {
  const held = useRef<{ pointerId: number; bounds: DOMRect } | 'keyboard' | null>(null);

  function outside(event: PointerEvent<HTMLButtonElement>, bounds: DOMRect) {
    const current = event.currentTarget.getBoundingClientRect();
    const contains = (rect: DOMRect) =>
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    // Feedback can reflow the composer; don't treat that alone as dragging away.
    return !contains(bounds) && !contains(current);
  }

  function finish(cancel: boolean) {
    held.current = null;
    if (cancel) onCancel();
    else onRelease();
  }

  return (
    <button
      type="button"
      className="ds-button ds-button--ghost ds-button--icon ds-chat-voice-button ds-chat-voice-mic"
      aria-label={label}
      title={label}
      data-active={active}
      disabled={disabled}
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary || held.current || active) return;
        const target = event.currentTarget;
        target.setPointerCapture(event.pointerId);
        held.current = { pointerId: event.pointerId, bounds: target.getBoundingClientRect() };
        onStart();
      }}
      onPointerMove={(event) => {
        const press = held.current;
        if (
          press &&
          press !== 'keyboard' &&
          press.pointerId === event.pointerId &&
          outside(event, press.bounds)
        ) {
          finish(true);
        }
      }}
      onPointerUp={(event) => {
        const press = held.current;
        if (press && press !== 'keyboard' && press.pointerId === event.pointerId) {
          finish(outside(event, press.bounds));
        }
      }}
      onLostPointerCapture={(event) => {
        const press = held.current;
        if (press && press !== 'keyboard' && press.pointerId === event.pointerId) finish(true);
      }}
      onPointerCancel={(event) => {
        const press = held.current;
        if (press && press !== 'keyboard' && press.pointerId === event.pointerId) finish(true);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && held.current) finish(true);
        if (event.key !== ' ' && event.key !== 'Enter') return;
        event.preventDefault();
        if (event.repeat || active || held.current) return;
        held.current = 'keyboard';
        onStart();
      }}
      onKeyUp={(event) => {
        if (event.key !== ' ' && event.key !== 'Enter') return;
        event.preventDefault();
        if (held.current === 'keyboard') finish(false);
      }}
      onBlur={() => {
        if (held.current === 'keyboard') finish(true);
      }}
      onClick={(event) => {
        if (event.detail === 0) onHint();
      }}
    >
      <Mic aria-hidden="true" size={18} />
    </button>
  );
}

export function ChatVoiceFeedback({
  status,
  partial,
  active,
}: {
  status?: string | undefined;
  partial: string;
  active: boolean;
}) {
  return (
    <div className="ds-chat-voice-feedback" data-active={active}>
      <span role="status">{status}</span>
      {partial && <span className="ds-chat-voice-feedback__transcript">{partial}</span>}
    </div>
  );
}

export function ChatReadAloud({
  readLabel,
  stopLabel,
  playing,
  disabled,
  onToggle,
}: {
  readLabel: string;
  stopLabel: string;
  playing: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  const label = playing ? stopLabel : readLabel;
  return (
    <button
      type="button"
      className="ds-button ds-button--ghost ds-button--icon ds-chat-voice-button"
      aria-label={label}
      title={label}
      disabled={disabled}
      data-active={playing}
      onClick={onToggle}
    >
      {playing ? <Square aria-hidden="true" size={16} /> : <Volume2 aria-hidden="true" size={16} />}
    </button>
  );
}

export function ChatAutoRead({
  label,
  enabled,
  onToggle,
}: {
  label: string;
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="ds-button ds-button--ghost ds-button--icon ds-chat-voice-button"
      aria-label={label}
      title={label}
      aria-pressed={enabled}
      data-active={enabled}
      onClick={onToggle}
    >
      {enabled ? (
        <Volume2 aria-hidden="true" size={18} />
      ) : (
        <VolumeX aria-hidden="true" size={18} />
      )}
    </button>
  );
}

export function ChatVoiceOptions({
  label,
  triggerLabel,
  closeLabel,
  options,
  value,
  hint,
  onChange,
}: {
  label: string;
  closeLabel: string;
  triggerLabel: string;
  options: readonly SelectOption[];
  value: string;
  hint?: string | undefined;
  onChange: (value: string) => void;
}) {
  return (
    <ChatOptions title={label} label={triggerLabel} closeLabel={closeLabel}>
      <SelectField label={label} options={options} value={value} onChange={onChange} />
      {hint && <Text variant="muted">{hint}</Text>}
    </ChatOptions>
  );
}

export function ChatOptions({
  label,
  title,
  closeLabel,
  accessibleLabel,
  variant = 'options',
  disabled,
  children,
}: {
  label: string;
  title: string;
  closeLabel: string;
  accessibleLabel?: string;
  variant?: 'options' | 'selector';
  disabled?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="ds-button ds-button--subtle ds-button--small ds-chat-voice-button"
        aria-haspopup="dialog"
        aria-label={accessibleLabel}
        data-variant={variant}
        disabled={disabled}
        title={accessibleLabel ?? title}
        onClick={() => setOpen(true)}
      >
        {variant === 'options' ? (
          <>
            <SlidersHorizontal aria-hidden="true" size={16} /> {label}
          </>
        ) : (
          <>
            {label} <ChevronDown aria-hidden="true" size={14} />
          </>
        )}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title} closeLabel={closeLabel}>
        {children}
      </Sheet>
    </>
  );
}
