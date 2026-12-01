import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Square } from 'lucide-react';
import { Icon } from '../typography';
import { Button, ButtonLink } from '../buttons';
import { Link } from 'react-router';
import { AudioPlayer } from '../audio';
import './styles.css';
export { ChatMarkdown } from './ChatMarkdown';
export { ChatPhotoGallery, type GalleryPhoto } from './ChatPhotoGallery';

export {
  ChatAutoRead,
  ChatMicrophone,
  ChatReadAloud,
  ChatVoiceFeedback,
  ChatVoiceOptions,
  ChatOptions,
} from './voice';

/** Coluna do chat: mensagens rolam e o compositor fica preso no rodapé. */
export function ChatLayout({ children, composer }: { children: ReactNode; composer: ReactNode }) {
  return (
    <div className="ds-chat">
      {children}
      <div className="ds-chat__composer">{composer}</div>
    </div>
  );
}

export interface ChatMessageListProps {
  /** Nome acessível do histórico (ex.: "Conversa com o assistente"). */
  label: string;
  /** Muda a cada mensagem/trecho novo: a lista rola até o fim. */
  scrollKey?: string | number;
  children: ReactNode;
}

/** Histórico com role="log": leitores de tela anunciam as mensagens novas. */
export function ChatMessageList({ label, scrollKey, children }: ChatMessageListProps) {
  const logRef = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const anchor = useRef<number | null>(null);
  useEffect(() => {
    const log = logRef.current;
    if (!log || !follow.current) return;
    const last = log.lastElementChild;
    const references = last?.matches('.ds-chat__row--assistant')
      ? last.previousElementSibling
      : null;
    const end = log.scrollHeight - log.clientHeight;
    // Keep the references visible when a long reply would scroll them out of view.
    if (references?.matches('.ds-chat__references')) {
      const top =
        references.getBoundingClientRect().top - log.getBoundingClientRect().top + log.scrollTop;
      anchor.current = Math.max(0, Math.min(end, top - 2));
      log.scrollTop = anchor.current;
    } else {
      anchor.current = null;
      log.scrollTop = end;
    }
  }, [scrollKey]);
  return (
    <div
      className="ds-chat__log"
      ref={logRef}
      role="log"
      tabIndex={0}
      aria-live="polite"
      aria-label={label}
      onScroll={({ currentTarget: log }) => {
        const nearEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 32;
        const atAnchor = anchor.current !== null && Math.abs(log.scrollTop - anchor.current) < 2;
        follow.current = nearEnd || atAnchor;
        if (!atAnchor) anchor.current = null;
      }}
    >
      {children}
    </div>
  );
}

export type ChatRole = 'user' | 'assistant';

export interface ChatBubbleProps {
  role: ChatRole;
  /** Quem fala, lido por leitores de tela (ex.: "Você", "Assistente"). */
  author: string;
  children: ReactNode;
  tone?: 'normal' | 'error';
  source?: string | undefined;
  action?: ReactNode;
}

export function ChatBubble({
  role,
  author,
  children,
  tone = 'normal',
  source,
  action,
}: ChatBubbleProps) {
  return (
    <div className={`ds-chat__row ds-chat__row--${role}`}>
      <div
        className={[
          'ds-chat__bubble',
          `ds-chat__bubble--${role}`,
          tone === 'error' ? 'ds-chat__bubble--error' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <span className="ds-visually-hidden">{author}: </span>
        {children}
      </div>
      {(action != null || !!source) && (
        <div className="ds-chat__meta">
          {action}
          {source && <span className="ds-chat__source">{source}</span>}
        </div>
      )}
    </div>
  );
}

export function ChatErrorActions({ items }: { items: readonly { label: string; url: string }[] }) {
  return (
    <div className="ds-chat__error-actions">
      {items.map(({ label, url }) => (
        <a key={url} href={url} target="_blank" rel="noopener noreferrer">
          {label}
        </a>
      ))}
    </div>
  );
}

/** Três pontos animados enquanto o assistente responde. */
export function TypingIndicator({ label }: { label: string }) {
  return (
    <div className="ds-chat__row ds-chat__row--assistant">
      <div className="ds-chat__typing" role="status">
        <span className="ds-visually-hidden">{label}</span>
        <span className="ds-chat__dot" aria-hidden="true" />
        <span className="ds-chat__dot" aria-hidden="true" />
        <span className="ds-chat__dot" aria-hidden="true" />
      </div>
    </div>
  );
}

export function ToolActivityGroup({
  title,
  summary,
  children,
}: {
  title: string;
  summary?: string | undefined;
  children: ReactNode;
}) {
  return (
    <details className="ds-chat__tool-group">
      <summary className="ds-chat__tool-head">
        <Icon name="list" />
        <span className="ds-chat__tool-group-label">
          {title}
          {summary && <> · {summary}</>}
        </span>
        <Icon name="chevron-right" size={14} className="ds-chat__tool-chevron" />
      </summary>
      <div className="ds-chat__tool-group-body">{children}</div>
    </details>
  );
}

export type ToolCallStatus = 'running' | 'awaiting' | 'done' | 'error' | 'rejected';

export interface ToolActivityRowProps {
  /** Cabeçalho da etapa, incluindo o nome da ferramenta. */
  title: string;
  /** Optional short counts, shown after the label in the compact row. */
  summary?: string | undefined;
  /** Nome técnico (ex.: boxes_list_boxes). */
  name: string;
  status: ToolCallStatus;
  icon: string;
  duration: string | null;
  statusLabel: string;
  argsLabel: string;
  /** Argumentos já formatados (JSON). */
  args: string;
  resultLabel: string;
  /** Resultado formatado; null enquanto roda. */
  result: string | null;
  /** Botões de confirmação, quando a chamada espera o usuário. */
  actions?: ReactNode;
  /** Previews that must stay visible with the technical details closed. */
  preview?: ReactNode;
}

const STATUS_ICON: Record<ToolCallStatus, string> = {
  running: 'loader-circle',
  awaiting: 'hand',
  done: 'check',
  error: 'circle-alert',
  rejected: 'ban',
};

/** One native disclosure per step; confirmations stay visible even when details are closed. */
export function ToolActivityRow(props: ToolActivityRowProps) {
  const {
    title,
    icon,
    name,
    status,
    statusLabel,
    summary,
    duration,
    argsLabel,
    args,
    resultLabel,
    result,
    actions,
    preview,
  } = props;
  const awaiting = status === 'awaiting';
  return (
    <div className={`ds-chat__tool ds-chat__tool--${status}`}>
      {awaiting && (
        <div className="ds-chat__tool-pending" role="status">
          <Icon name="hand" />
          {statusLabel}
        </div>
      )}
      <details>
        <summary
          className="ds-chat__tool-head"
          title={[title, summary, statusLabel].filter(Boolean).join(' · ')}
        >
          <Icon name={icon} />
          <span className="ds-chat__tool-label">{title}</span>
          {summary && <span className="ds-chat__tool-summary">{summary}</span>}
          {!awaiting && (
            <span className="ds-chat__tool-status" role="status">
              <Icon name={STATUS_ICON[status]} size={14} />
              <span className="ds-visually-hidden">{statusLabel}</span>
            </span>
          )}
          {!awaiting && duration && <span className="ds-chat__tool-duration">{duration}</span>}
          <Icon name="chevron-right" size={14} className="ds-chat__tool-chevron" />
        </summary>
        <div className="ds-chat__tool-details">
          <code>{name}</code>
          <dl>
            {!awaiting && (
              <>
                <dt>{argsLabel}</dt>
                <dd>
                  <pre>{args}</pre>
                </dd>
              </>
            )}
            {result !== null && (
              <>
                <dt>{resultLabel}</dt>
                <dd>
                  <pre>{result}</pre>
                </dd>
              </>
            )}
          </dl>
        </div>
      </details>
      {preview}
      {awaiting && (
        <dl className="ds-chat__tool-parameters">
          <dt>{argsLabel}</dt>
          <dd>
            <pre>{args}</pre>
          </dd>
        </dl>
      )}
      {actions && <div className="ds-chat__tool-actions">{actions}</div>}
    </div>
  );
}

export function ChatReferences({
  label,
  count,
  inline = false,
  children,
}: {
  label: string;
  inline?: boolean;
  count: number;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div
      className={inline ? 'ds-chat__highlight' : 'ds-chat__references'}
      role="group"
      aria-labelledby={id}
    >
      <div className="ds-visually-hidden">
        <span id={id}>{label}</span>
        <span className="ds-chat__references-count">{count}</span>
      </div>
      {children}
    </div>
  );
}

export interface ChatEntityLink {
  to: string;
  label: string;
  typeLabel?: string;
  caption?: string;
  shortLabel?: string;
  icon: string;
}

export function ChatEntityCards({
  label,
  items,
  prefix,
  inline = false,
}: {
  label: string;
  items: readonly ChatEntityLink[];
  prefix?: string | undefined;
  inline?: boolean;
}) {
  return (
    <ul className="ds-chat__entity-list" data-inline={inline} aria-label={label}>
      {prefix && (
        <li className="ds-chat__references-prefix" aria-hidden="true">
          {prefix}:
        </li>
      )}
      {items.map(({ to, label: title, shortLabel, typeLabel, caption, icon }, i) => {
        const description = [...new Set([typeLabel, title, caption].filter(Boolean))].join(' · ');
        return (
          <li key={`${to}:${i}`}>
            <Link className="ds-chat__entity" to={to} title={description} aria-label={description}>
              <Icon name={icon} size={inline ? 14 : 12} />
              <span className="ds-chat__entity-label">{shortLabel ?? title}</span>
            </Link>
            {inline && caption && caption !== title && (
              <span className="ds-chat__entity-caption">{caption}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function ChatMediaList({
  children,
  layout,
}: {
  children: ReactNode;
  layout?: 'photo' | 'audio';
}) {
  return (
    <div className="ds-chat__media-list" data-layout={layout}>
      {children}
    </div>
  );
}

export interface ChatMediaCardProps {
  kind: 'photo' | 'audio';
  src: string | null;
  label: string;
  origin: string;
  sourcePath: string;
  text?: string | undefined;
  caption?: string | undefined;
  notice?: string | undefined;
  transcriptLabel?: string;
  featured?: boolean;
  links?: readonly { to: string; label: string }[] | undefined;
}

export function ChatMediaCard({
  kind,
  src,
  label,
  origin,
  sourcePath,
  text,
  caption,
  notice,
  transcriptLabel,
  featured = false,
  links,
}: ChatMediaCardProps) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const heading = caption ?? (kind === 'photo' && featured ? text : null);
  return (
    <figure
      className={`ds-chat__media ds-chat__media--${kind}${featured ? ' ds-chat__media--featured' : ''}`}
    >
      {kind === 'photo' && src && src !== failedSource ? (
        <img
          src={src}
          alt={text && text !== heading ? text : heading ? '' : label}
          loading="lazy"
          onError={() => setFailedSource(src)}
        />
      ) : kind === 'audio' && src ? (
        <AudioPlayer src={src} label={`${label} · ${origin}`} />
      ) : (
        <span className="ds-chat__media-placeholder" title={notice}>
          <Icon name={kind === 'photo' ? 'image' : 'audio-lines'} />
          <span>{notice ?? label}</span>
        </span>
      )}
      <figcaption>
        {heading && <strong>{heading}</strong>}
        {kind === 'audio' &&
          text &&
          text !== caption &&
          (transcriptLabel ? (
            <details className="ds-chat__transcript">
              <summary>
                <Icon name="chevron-right" size={14} />
                {transcriptLabel}
              </summary>
              <p>{text}</p>
            </details>
          ) : (
            <p>{text}</p>
          ))}
        {featured ? (
          <>
            {!links?.length && <span>{origin}</span>}
            {!!links?.length && (
              <div className="ds-chat__media-links">
                {links.map(({ to, label: linkLabel }) => (
                  <ButtonLink key={to} to={to} size="small" variant="subtle">
                    {linkLabel} <Icon name="chevron-right" size={14} />
                  </ButtonLink>
                ))}
              </div>
            )}
          </>
        ) : (
          <ButtonLink to={sourcePath} size="small" variant="subtle">
            {origin}
          </ButtonLink>
        )}
      </figcaption>
    </figure>
  );
}

/** Linha secundária do compositor, acima do campo de texto. */
export function ChatUsageMeter({
  label,
  value,
  max,
  valueText,
  exactText,
  warning,
  action,
}: {
  label: string;
  value: number;
  max: number;
  valueText: string;
  exactText: string;
  warning?: string | undefined;
  action?: ReactNode;
}) {
  return (
    <div className="ds-chat__usage" data-warning={!!warning} data-limit={value >= max}>
      <div className="ds-chat__usage-row">
        <meter
          aria-label={label}
          aria-valuetext={exactText}
          title={exactText}
          min={0}
          max={max}
          value={Math.min(value, max)}
        />
        <span aria-hidden="true">{valueText}</span>
      </div>
      <div className="ds-chat__usage-status">
        <span role="status">{warning}</span>
        {action}
      </div>
    </div>
  );
}

export function ChatComposerToolbar({ notice, children }: { notice: string; children: ReactNode }) {
  return (
    <div className="ds-chat__toolbar">
      <p>{notice}</p>
      <div className="ds-chat__toolbar-actions">{children}</div>
    </div>
  );
}

export interface ChatComposerProps {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  sendLabel: string;
  /** Desliga o envio (ex.: enquanto o assistente responde). */
  disabled?: boolean;
  /** Ações ao lado do campo (ex.: microfone ou leitura). */
  secondaryAction?: ReactNode;
  stop?: { label: string; onClick: () => void } | undefined;
}

/** Caixa de texto que cresce; Enter envia e Shift+Enter quebra a linha. */
export function ChatComposer(props: ChatComposerProps) {
  const { label, placeholder, value, onChange, onSubmit, sendLabel, disabled = false } = props;
  const id = useId();
  const canSend = !disabled && value.trim().length > 0;
  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (canSend) onSubmit();
    }
  }
  return (
    <form
      className="ds-chat__form"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSend) onSubmit();
      }}
    >
      <label className="ds-visually-hidden" htmlFor={id}>
        {label}
      </label>
      <textarea
        id={id}
        className="ds-input ds-chat__input"
        rows={1}
        value={value}
        placeholder={placeholder}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        onKeyDown={handleKeyDown}
      />
      {props.secondaryAction}
      {props.stop ? (
        <Button
          size="icon"
          variant="secondary"
          onClick={props.stop.onClick}
          accessibleLabel={props.stop.label}
        >
          <Square size={16} aria-hidden="true" />
        </Button>
      ) : (
        <Button type="submit" size="icon" disabled={!canSend} accessibleLabel={sendLabel}>
          <Icon name="arrow-up" size={20} />
        </Button>
      )}
    </form>
  );
}

export interface QuickReply {
  id: string;
  label: string;
}

/** Sugestões de texto discretas que enviam uma pergunta pronta. */
export function QuickReplies({
  label,
  items,
  onSelect,
  description,
  disabled = false,
}: {
  label: string;
  description?: string;
  items: readonly QuickReply[];
  onSelect: (id: string) => void;
  disabled?: boolean;
}) {
  const hintId = useId();
  return (
    <div className="ds-chat__chips" role="group" aria-label={label}>
      {description && (
        <span id={hintId} className="ds-chat__chips-hint">
          {description}
        </span>
      )}
      <div className="ds-chat__chips-row">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className="ds-chat__chip"
            aria-describedby={description ? hintId : undefined}
            disabled={disabled}
            onClick={() => {
              onSelect(item.id);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
