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

export interface PhotoThumb {
  id: string;
  url: string | null;
  alt: string;
  /** Marca visual (ex.: descrição pendente). */
  pending?: boolean;
  onOpen: () => void;
}

export function PhotoGrid({ photos }: { photos: readonly PhotoThumb[] }) {
  return (
    <div className="ds-photo-grid">
      {photos.map((photo) => (
        <button
          key={photo.id}
          type="button"
          className="ds-photo-thumb"
          onClick={photo.onOpen}
          aria-label={photo.alt}
        >
          {photo.url ? (
            <img src={photo.url} alt="" loading="lazy" />
          ) : (
            <span className="ds-spinner" />
          )}
          {photo.pending && <span className="ds-photo-thumb__dot" aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}

export function PhotoView({ url, alt }: { url: string | null; alt: string }) {
  return (
    <div className="ds-photo-view">
      {url ? <img src={url} alt={alt} /> : <span className="ds-spinner" />}
    </div>
  );
}
