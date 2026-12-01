import {
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { MediaField } from '../media';
import './styles.css';

export interface HoldToRecordButtonProps {
  /** Rótulo acessível do botão (ex.: "Segure para gravar"). */
  label: string;
  /** Texto abaixo do botão quando não está gravando. */
  hint: string;
  recording: boolean;
  /** Pedindo o microfone (antes de começar a gravar). */
  busy?: boolean;
  disabled?: boolean;
  /** Tempo gravado já formatado (ex.: 0:07). */
  elapsed: string;
  /** Nível de entrada de 0 a 1. */
  level: number;
  levelLabel: string;
  onStart: () => void;
  onStop: () => void;
}

const MIC_STAND = 'M6 11a6 6 0 0 0 12 0M12 17v4M8.5 21h7';

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" width="44" height="44" aria-hidden="true" focusable="false">
      <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
      <path d={MIC_STAND} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Botão grande de "segure para gravar": pressionar (dedo, mouse, Espaço/Enter) chama
 * `onStart`; soltar, sair do botão ou cancelar chama `onStop` uma única vez.
 */
export function HoldToRecordButton({
  label,
  hint,
  recording,
  busy = false,
  disabled = false,
  elapsed,
  level,
  levelLabel,
  onStart,
  onStop,
}: HoldToRecordButtonProps) {
  const pressed = useRef(false);

  function press() {
    if (pressed.current || disabled) return;
    pressed.current = true;
    onStart();
  }
  function release() {
    if (!pressed.current) return;
    pressed.current = false;
    onStop();
  }
  function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    press();
  }
  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (!event.repeat) press();
  }
  function handleKeyUp(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    release();
  }

  const percent = Math.round(Math.max(0, Math.min(1, level)) * 100);
  const state = recording ? 'recording' : busy ? 'busy' : 'idle';
  return (
    <div className={`ds-record ds-record--${state}`}>
      <button
        type="button"
        className="ds-record__button"
        aria-label={label}
        aria-pressed={recording}
        disabled={disabled}
        style={{ '--ds-record-level': String(level) } as CSSProperties}
        onPointerDown={handlePointerDown}
        onPointerUp={release}
        onPointerLeave={release}
        onPointerCancel={release}
        onBlur={release}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onContextMenu={(event) => {
          event.preventDefault();
        }}
      >
        <MicIcon />
      </button>
      <span className="ds-record__status" aria-live="polite">
        {recording ? elapsed : hint}
      </span>
      <span
        className="ds-record__meter"
        role="meter"
        aria-label={levelLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span className="ds-record__meter-fill" style={{ width: `${percent}%` }} />
      </span>
    </div>
  );
}

/** Player nativo do navegador; sem URL, mostra o carregamento. */
export function AudioPlayer({ src, label }: { src: string | null; label: string }) {
  if (!src) return <span className="ds-spinner" aria-label={label} />;
  return (
    <audio className="ds-audio-player" controls preload="metadata" src={src} aria-label={label} />
  );
}

export function AudioList({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul className="ds-audio-list" aria-label={label}>
      {children}
    </ul>
  );
}

export interface AudioClipProps {
  title: ReactNode;
  /** Linha secundária (duração, autor). */
  meta: ReactNode;
  src: string | null;
  playerLabel: string;
  /** Transcrição; `null` mostra `pendingLabel`. */
  transcript: string | null;
  pendingLabel: string;
  transcriptLabel: string;
  /** Quem transcreveu (ex.: "IA", "você"). */
  transcriptSource?: string | readonly string[] | null;
  transcriptEmptyLabel?: string;
  transcriptAction?: ReactNode;
  /** Ações (ex.: remover). */
  actions?: ReactNode;
  /** Estado de envio (áudio ainda na fila); esconde a transcrição. */
  status?: { label: string; tone: 'info' | 'error' } | null;
}

/** Um áudio da lista: título, dados, player, transcrição e ações. */
export function AudioClip({
  title,
  meta,
  src,
  playerLabel,
  transcript,
  pendingLabel,
  transcriptLabel,
  transcriptSource,
  transcriptEmptyLabel,
  transcriptAction,
  actions,
  status,
}: AudioClipProps) {
  return (
    <li className="ds-audio-clip">
      <span className="ds-audio-clip__header">
        <span className="ds-audio-clip__title">{title}</span>
        <span className="ds-audio-clip__meta">{meta}</span>
      </span>
      <AudioPlayer src={src} label={playerLabel} />
      {status ? (
        <span
          className={`ds-upload-status ds-upload-status--${status.tone}`}
          role={status.tone === 'error' ? 'alert' : 'status'}
        >
          {status.label}
        </span>
      ) : (
        <MediaField
          label={transcriptLabel}
          value={transcriptEmptyLabel === undefined && transcript === '' ? null : transcript}
          {...(transcriptEmptyLabel === undefined ? {} : { emptyLabel: transcriptEmptyLabel })}
          pendingLabel={pendingLabel}
          labelAction={transcriptAction}
          source={transcriptSource ?? null}
        />
      )}
      {actions && <span className="ds-audio-clip__actions">{actions}</span>}
    </li>
  );
}
