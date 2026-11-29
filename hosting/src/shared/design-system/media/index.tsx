import { useId, type ChangeEvent } from 'react';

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
  /** Quem preencheu (ex.: "IA", "você"). */
  source?: string | null;
}

/** Um texto de mídia (descrição, OCR, transcrição) com rótulo, origem e estado pendente. */
export function MediaField({ label, value, pendingLabel, emptyLabel, source }: MediaFieldProps) {
  const pending = value === null;
  const empty = value === '';
  return (
    <span className="ds-media-field">
      <span className="ds-media-field__label">
        {label}
        {pending ? (
          <span className="ds-media-field__badge ds-media-field__badge--pending">
            {pendingLabel}
          </span>
        ) : (
          source && <span className="ds-media-field__badge">{source}</span>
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
    </span>
  );
}

export interface PhotoCardItem {
  id: string;
  url: string | null;
  alt: string;
  openLabel: string;
  onOpen: () => void;
  fields: readonly (MediaFieldProps & { id: string })[];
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
          <button
            type="button"
            className="ds-photo-thumb ds-photo-card__thumb"
            onClick={photo.onOpen}
            aria-label={photo.openLabel}
          >
            {photo.url ? (
              <img src={photo.url} alt={photo.alt} loading="lazy" />
            ) : (
              <span className="ds-spinner" />
            )}
          </button>
          <span className="ds-photo-card__fields">
            {photo.fields.map(({ id, ...field }) => (
              <MediaField key={id} {...field} />
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}
