import { useId, type ChangeEvent, type ReactNode } from 'react';
import './thumbnail.css';
import './origin.css';

export { Thumbnail } from './thumbnail';

export interface AvatarProps {
  name: string;
  photoURL?: string | null;
  size?: 'small' | 'large';
}

/** Foto redonda ou a inicial do nome. */
export function Avatar({ name, photoURL, size = 'small' }: AvatarProps) {
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? '?';
  return (
    <span className={`ds-avatar ds-avatar--${size}`} aria-hidden="true">
      {photoURL ? <img src={photoURL} alt="" referrerPolicy="no-referrer" /> : initial}
    </span>
  );
}

export function AvatarButton({
  label,
  onClick,
  ...avatar
}: AvatarProps & { label: string; onClick: () => void }) {
  return (
    <button type="button" className="ds-avatar-button" onClick={onClick} aria-label={label}>
      <Avatar {...avatar} />
    </button>
  );
}

export interface FileButtonProps {
  label: string;
  onFiles: (files: File[]) => void;
  accept?: string;
  /** Abre a câmera traseira direto em celulares. */
  capture?: boolean;
  multiple?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary';
  size?: 'medium' | 'large';
  block?: boolean;
}

/** Botão que abre o seletor de arquivos/câmera do sistema. */
export function FileButton({
  label,
  onFiles,
  accept = 'image/*',
  capture = false,
  multiple = false,
  disabled = false,
  variant = 'secondary',
  size = 'medium',
  block = false,
}: FileButtonProps) {
  const id = useId();
  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length > 0) onFiles(files);
  }
  return (
    <label
      htmlFor={id}
      className={[
        'ds-button',
        `ds-button--${variant}`,
        size === 'large' ? 'ds-button--large' : '',
        block ? 'ds-button--block' : '',
        disabled ? 'ds-button--disabled' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      aria-disabled={disabled || undefined}
    >
      {label}
      <input
        id={id}
        className="ds-visually-hidden"
        type="file"
        accept={accept}
        capture={capture ? 'environment' : undefined}
        multiple={multiple}
        disabled={disabled}
        onChange={handleChange}
      />
    </label>
  );
}

export function PhotoView({ url, alt }: { url: string | null; alt: string }) {
  return (
    <div className="ds-photo-view">
      {url ? <img src={url} alt={alt} /> : <span className="ds-spinner" />}
    </div>
  );
}

export interface MediaFieldProps {
  label: string;
  /** Texto preenchido; `null` mostra `pendingLabel`; `''` mostra `emptyLabel`. */
  value: string | null;
  pendingLabel: string;
  emptyLabel?: string;
  labelAction?: ReactNode;
  /** Origem e modelo de cada parte do texto, conforme registrado. */
  source?: string | readonly string[] | null | undefined;
}

/** Metadado não interativo, exibido depois do conteúdo. */
export function MediaOrigin({ source }: { source: MediaFieldProps['source'] }) {
  const entries = typeof source === 'string' ? [source] : source;
  if (!entries?.length) return null;
  return (
    <span className="ds-media-origin">
      {entries.map((entry) => (
        <span key={entry}>{entry}</span>
      ))}
    </span>
  );
}

/** Um texto de mídia (descrição, OCR, transcrição) com rótulo, origem e estado pendente. */
export function MediaField({
  label,
  value,
  pendingLabel,
  emptyLabel,
  source,
  labelAction,
}: MediaFieldProps) {
  const pending = value === null;
  const empty = value === '';
  return (
    <span className="ds-media-field">
      <span className="ds-media-field__label">
        {label}
        {!pending && labelAction && <span className="ds-media-field__action">{labelAction}</span>}
        {pending && (
          <span className="ds-media-field__badge ds-media-field__badge--pending">
            {pendingLabel}
          </span>
        )}
      </span>
      {!pending && (
        <span
          className={
            empty ? 'ds-media-field__value ds-media-field__value--empty' : 'ds-media-field__value'
          }
        >
          {empty ? emptyLabel : value}
        </span>
      )}
      {!pending && <MediaOrigin source={source} />}
    </span>
  );
}

export interface PhotoCardItem {
  id: string;
  url: string | null;
  alt: string;
  openLabel: string;
  /** Sem `onOpen` a miniatura não é clicável (ex.: foto ainda na fila de envio). */
  onOpen?: () => void;
  fields: readonly (MediaFieldProps & { id: string })[];
  /** Estado de envio (ex.: "Na fila", "Enviando… 40%", "Erro"). */
  status?: { label: string; tone: 'info' | 'error' } | null;
  /** Ações do cartão (ex.: tentar de novo, descartar). */
  actions?: ReactNode;
}

function PhotoThumbImage({ url, alt }: { url: string | null; alt: string }) {
  return url ? <img src={url} alt={alt} loading="lazy" /> : <span className="ds-spinner" />;
}

/** Lista de fotos em cartões: miniatura e os textos visíveis sem precisar abrir. */
export function PhotoCardList({
  photos,
  label,
}: {
  photos: readonly PhotoCardItem[];
  label: string;
}) {
  return (
    <ul className="ds-photo-cards" aria-label={label}>
      {photos.map((photo) => (
        <li key={photo.id} className="ds-photo-card">
          {photo.onOpen ? (
            <button
              type="button"
              className="ds-photo-thumb ds-photo-card__thumb"
              onClick={photo.onOpen}
              aria-label={photo.openLabel}
            >
              <PhotoThumbImage url={photo.url} alt={photo.alt} />
            </button>
          ) : (
            <span className="ds-photo-thumb ds-photo-card__thumb">
              <PhotoThumbImage url={photo.url} alt={photo.alt} />
            </span>
          )}
          <span className="ds-photo-card__fields">
            {photo.status && (
              <span
                className={`ds-upload-status ds-upload-status--${photo.status.tone}`}
                role={photo.status.tone === 'error' ? 'alert' : 'status'}
              >
                {photo.status.label}
              </span>
            )}
            {photo.fields.map(({ id, ...field }) => (
              <MediaField key={id} {...field} />
            ))}
            {photo.actions && <span className="ds-photo-card__actions">{photo.actions}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

export interface PersonListEntry {
  id: string;
  name: string;
  photoURL?: string | null;
}

/** Pessoas com avatar (foto ou inicial) e nome, lado a lado. */
export function PersonList({
  people,
  label,
}: {
  people: readonly PersonListEntry[];
  label: string;
}) {
  return (
    <ul className="ds-person-list" aria-label={label}>
      {people.map((person) => (
        <li key={person.id} className="ds-person">
          <Avatar name={person.name} photoURL={person.photoURL ?? null} />
          <span className="ds-text">{person.name}</span>
        </li>
      ))}
    </ul>
  );
}
