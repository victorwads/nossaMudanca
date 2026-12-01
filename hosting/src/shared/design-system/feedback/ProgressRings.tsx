import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { Link } from 'react-router';
import { Icon } from '../typography/Icon';
import './progressRings.css';

export interface ProgressRingRow {
  id: string;
  to: string;
  /** Accessible name of the link, also its visible text in list layout. */
  title: string;
  subtitle?: string | undefined;
  /** Short visible text under a thumbnail (for example the box code). */
  caption?: string | undefined;
  /** Local object URL for the thumbnail; absent while it is still loading. */
  thumbnailUrl?: string | undefined;
  /** Small play/pause button next to the link. The bytes come from the local media cache. */
  audio?:
    | {
        loadBlob: () => Promise<Blob>;
        playLabel: string;
        pauseLabel: string;
        errorLabel: string;
      }
    | undefined;
}

export interface ProgressRingPopover {
  layout: 'list' | 'thumbnails';
  rows: readonly ProgressRingRow[];
  /** Text for pending entries beyond the visible rows (for example "and 4 more"). */
  moreLabel?: string | undefined;
  loading: boolean;
  loadingLabel: string;
  emptyLabel: string;
  settingsTo: string;
  settingsLabel: string;
}

export interface ProgressRingItem {
  id: string;
  icon: string;
  label: string;
  count: string;
  value: number;
  max: number;
  popover: ProgressRingPopover;
  /** Called when the list opens or closes, so the owner loads data only while it is visible. */
  onOpenChange?: ((open: boolean) => void) | undefined;
}

const HOVER_OPEN_MS = 120;
const HOVER_CLOSE_MS = 220;
const MARGIN = 8;
const WIDTH = 352;
const FLIP_BELOW = 280;

let stopCurrentAudio: (() => void) | null = null;

function AudioToggle({ audio }: { audio: NonNullable<ProgressRingRow['audio']> }) {
  const [state, setState] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle');
  const player = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);
  const stop = useCallback(() => {
    player.current?.pause();
    setState((current) => (current === 'playing' ? 'idle' : current));
  }, []);
  useEffect(
    () => () => {
      player.current?.pause();
      if (url.current) URL.revokeObjectURL(url.current);
      if (stopCurrentAudio === stop) stopCurrentAudio = null;
    },
    [stop],
  );

  async function toggle() {
    if (state === 'playing') {
      stop();
      return;
    }
    if (state === 'loading') return;
    try {
      if (!player.current) {
        setState('loading');
        const blob = await audio.loadBlob();
        url.current = URL.createObjectURL(blob);
        const element = new Audio(url.current);
        element.addEventListener('ended', () => {
          setState('idle');
        });
        player.current = element;
      }
      if (stopCurrentAudio && stopCurrentAudio !== stop) stopCurrentAudio();
      stopCurrentAudio = stop;
      await player.current.play();
      setState('playing');
    } catch {
      setState('error');
    }
  }

  const playing = state === 'playing';
  const icon =
    state === 'loading'
      ? 'loader-circle'
      : state === 'error'
        ? 'circle-alert'
        : playing
          ? 'pause'
          : 'play';
  return (
    <button
      type="button"
      className="ds-progress-popover__audio"
      aria-label={
        state === 'error' ? audio.errorLabel : playing ? audio.pauseLabel : audio.playLabel
      }
      aria-pressed={playing}
      aria-busy={state === 'loading' || undefined}
      onClick={() => void toggle()}
    >
      <Icon name={icon} size={18} />
    </button>
  );
}

function PopoverBody({ popover }: { popover: ProgressRingPopover }) {
  const { rows, layout } = popover;
  return (
    <div className="ds-progress-popover__body">
      {rows.length === 0 ? (
        <p className="ds-progress-popover__note" role="status">
          {popover.loading ? popover.loadingLabel : popover.emptyLabel}
        </p>
      ) : (
        <ul className={`ds-progress-popover__list ds-progress-popover__list--${layout}`}>
          {rows.map((row) => (
            <li key={row.id} className="ds-progress-popover__row">
              {row.audio && <AudioToggle audio={row.audio} />}
              <Link
                className="ds-progress-popover__link"
                to={row.to}
                {...(layout === 'thumbnails' ? { 'aria-label': row.title, title: row.title } : {})}
              >
                {layout === 'thumbnails' && (
                  <span className="ds-progress-popover__thumb">
                    {row.thumbnailUrl ? (
                      <img src={row.thumbnailUrl} alt="" />
                    ) : (
                      <Icon name="image" size={20} />
                    )}
                  </span>
                )}
                <span className="ds-progress-popover__text">
                  <strong>
                    {layout === 'thumbnails' ? (row.caption ?? row.title) : row.title}
                  </strong>
                  {row.subtitle && <span>{row.subtitle}</span>}
                </span>
                {layout === 'list' && (
                  <Icon name="chevron-right" size={16} className="ds-progress-popover__chevron" />
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {popover.moreLabel && <p className="ds-progress-popover__more">{popover.moreLabel}</p>}
    </div>
  );
}

function ProgressRing({ item }: { item: ProgressRingItem }) {
  const { icon, label, count, value, max, popover, onOpenChange } = item;
  const percent = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<CSSProperties>({});
  const pinned = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const popoverId = useId();
  const title = `${label}: ${count}`;

  const change = useCallback(
    (next: boolean) => {
      window.clearTimeout(timer.current);
      setOpen(next);
      if (!next) pinned.current = false;
      onOpenChange?.(next);
    },
    [onOpenChange],
  );

  useLayoutEffect(() => {
    if (!open) return;
    function place() {
      const anchor = button.current?.getBoundingClientRect();
      if (!anchor) return;
      const width = Math.min(WIDTH, window.innerWidth - MARGIN * 2);
      const left = Math.max(
        MARGIN,
        Math.min(anchor.right - width, window.innerWidth - width - MARGIN),
      );
      const below = window.innerHeight - anchor.bottom - 4 - MARGIN;
      const above = anchor.top - 4 - MARGIN;
      // Near the bottom of the screen the list opens upwards instead of being squeezed.
      const flip = below < FLIP_BELOW && above > below;
      setPosition({
        ...(flip ? { bottom: window.innerHeight - anchor.top + 4 } : { top: anchor.bottom + 4 }),
        left,
        width,
        maxBlockSize: Math.max(160, flip ? above : below),
      });
    }
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function outside(event: globalThis.PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) change(false);
    }
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
    };
  }, [open, change]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function enter(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return;
    window.clearTimeout(timer.current);
    if (!open) timer.current = window.setTimeout(() => change(true), HOVER_OPEN_MS);
  }
  function leave(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || pinned.current) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      change(false);
    }, HOVER_CLOSE_MS);
  }
  function click() {
    if (!open) {
      pinned.current = true;
      change(true);
    } else if (pinned.current) change(false);
    else pinned.current = true;
  }
  function keyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !open) return;
    event.stopPropagation();
    change(false);
    button.current?.focus();
  }
  function blur(event: FocusEvent) {
    if (open && event.relatedTarget instanceof Node && !root.current?.contains(event.relatedTarget))
      change(false);
  }

  return (
    <div
      className="ds-progress-ring-item"
      ref={root}
      onPointerEnter={enter}
      onPointerLeave={leave}
      onKeyDown={keyDown}
      onBlur={blur}
    >
      <button
        type="button"
        className="ds-progress-ring"
        ref={button}
        aria-label={title}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        onClick={click}
      >
        <span className="ds-progress-ring__mark" aria-hidden="true">
          <svg className="ds-progress-ring__meter" viewBox="0 0 32 32" fill="none">
            <circle className="ds-progress-ring__track" cx="16" cy="16" r="14" />
            {percent > 0 && (
              <circle
                className="ds-progress-ring__value"
                cx="16"
                cy="16"
                r="14"
                pathLength="100"
                strokeDasharray={`${percent} 100`}
              />
            )}
          </svg>
          <Icon name={icon} size={16} />
        </span>
        <span className="ds-progress-ring__count" aria-hidden="true">
          <strong>{label}</strong>
          <span>{count}</span>
        </span>
      </button>
      {open && (
        <div
          className="ds-progress-popover"
          id={popoverId}
          role="dialog"
          aria-label={title}
          style={position}
          onClick={(event) => {
            if (event.target instanceof Element && event.target.closest('a')) change(false);
          }}
        >
          <div className="ds-progress-popover__header">
            <span className="ds-progress-popover__title">
              <strong>{label}</strong>
              <span>{count}</span>
            </span>
            <Link
              className="ds-progress-popover__gear"
              to={popover.settingsTo}
              aria-label={popover.settingsLabel}
              title={popover.settingsLabel}
            >
              <Icon name="settings" size={16} />
            </Link>
          </div>
          <PopoverBody popover={popover} />
        </div>
      )}
    </div>
  );
}

/** Work in progress. Hover, tap or focus opens a short list of what is still pending. */
export function ProgressRings({ items }: { items: readonly ProgressRingItem[] }) {
  if (items.length === 0) return null;
  return (
    <div className="ds-progress-rings">
      {items.map((item) => (
        <ProgressRing key={item.id} item={item} />
      ))}
    </div>
  );
}
