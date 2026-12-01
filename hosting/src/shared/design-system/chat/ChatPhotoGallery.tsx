import { useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X, Image as PhotoIcon } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '../buttons';
import './gallery.css';

export interface GalleryPhoto {
  id: string;
  src: string | null;
  loading: boolean;
  caption: string;
  description: string;
  ocr: string;
  links: readonly { to: string; label: string }[];
}
interface Labels {
  gallery: string;
  details: string;
  previous: string;
  next: string;
  close: string;
  description: string;
  ocr: string;
  noDescription: string;
  noOcr: string;
  loading: string;
  unavailable: string;
  position: (index: number, total: number) => string;
}
function PhotoInfo({ photo, labels }: { photo: GalleryPhoto; labels: Labels }) {
  return (
    <>
      <div className="ds-gallery__origins">
        {photo.links.map((link) => (
          <Link key={link.to} to={link.to}>
            {link.label}
          </Link>
        ))}
      </div>
      <dl className="ds-gallery__fields">
        <dt>{labels.description}</dt>
        <dd>{photo.description || labels.noDescription}</dd>
        <dt>{labels.ocr}</dt>
        <dd>{photo.ocr || labels.noOcr}</dd>
      </dl>
    </>
  );
}
function Photo({ photo, labels, alt }: { photo: GalleryPhoto; labels: Labels; alt: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  return photo.src && failed !== photo.src ? (
    <img src={photo.src} alt={alt} onError={() => setFailed(photo.src)} />
  ) : (
    <span className="ds-gallery__missing">
      <PhotoIcon size={20} aria-hidden="true" />
      {photo.loading ? labels.loading : labels.unavailable}
    </span>
  );
}
export function ChatPhotoGallery({
  photos,
  labels,
}: {
  photos: readonly GalleryPhoto[];
  labels: Labels;
}) {
  const [index, setIndex] = useState<number | null>(null);
  const selected = index === null ? undefined : photos[index];
  const dialog = useRef<HTMLDialogElement>(null),
    opener = useRef<HTMLButtonElement | null>(null),
    closeButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const isOpen = !!selected;
  useEffect(() => {
    const el = dialog.current;
    if (!el || !isOpen) return;
    el.showModal();
    closeButton.current?.focus();
    return () => {
      el.close();
      opener.current?.focus({ preventScroll: true });
    };
  }, [isOpen]);
  const step = (delta: number) =>
    setIndex((i) =>
      i === null || !photos.length ? null : (i + delta + photos.length) % photos.length,
    );
  return (
    <div className="ds-gallery" role="group" aria-label={labels.gallery}>
      {photos.map((photo, i) => {
        const position = labels.position(i + 1, photos.length);
        return (
          <figure key={`${photo.id}:${i}`} className="ds-gallery__tile">
            <button
              type="button"
              className="ds-gallery__open"
              aria-haspopup="dialog"
              aria-label={photo.caption ? `${position} · ${photo.caption}` : position}
              onClick={(e) => {
                opener.current = e.currentTarget;
                setIndex(i);
              }}
            >
              <Photo photo={photo} labels={labels} alt={photo.caption || position} />
            </button>
            <figcaption>
              <details>
                <summary>
                  {labels.details}
                  <span className="ds-visually-hidden"> · {position}</span>
                </summary>
                <PhotoInfo photo={photo} labels={labels} />
              </details>
            </figcaption>
          </figure>
        );
      })}
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="ds-gallery-viewer"
        onCancel={(e) => {
          e.preventDefault();
          setIndex(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            step(e.key === 'ArrowRight' ? 1 : -1);
          }
        }}
      >
        {selected && index !== null && (
          <>
            <header>
              <h2 id={titleId}>{labels.gallery}</h2>
              <span aria-live="polite">{labels.position(index + 1, photos.length)}</span>
              <Button
                size="icon"
                variant="ghost"
                accessibleLabel={labels.close}
                onClick={() => setIndex(null)}
                ref={closeButton}
              >
                <X size={20} aria-hidden="true" />
              </Button>
            </header>
            <div className="ds-gallery-viewer__body">
              <div
                className="ds-gallery-viewer__stage"
                onPointerDown={(e) => {
                  if (
                    e.pointerType !== 'touch' ||
                    !e.isPrimary ||
                    (e.target instanceof Element && e.target.closest('button'))
                  )
                    return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  start.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
                }}
                onPointerCancel={() => {
                  start.current = null;
                }}
                onPointerUp={(e) => {
                  const s = start.current;
                  start.current = null;
                  if (s?.id !== e.pointerId) return;
                  const x = e.clientX - s.x,
                    y = e.clientY - s.y;
                  if (Math.abs(x) > 48 && Math.abs(x) > Math.abs(y) * 1.3) step(x < 0 ? 1 : -1);
                }}
              >
                <Photo
                  photo={selected}
                  labels={labels}
                  alt={selected.caption || labels.position(index + 1, photos.length)}
                />
                {photos.length > 1 && (
                  <div className="ds-gallery-viewer__controls">
                    <Button
                      variant="secondary"
                      size="icon"
                      accessibleLabel={labels.previous}
                      onClick={() => step(-1)}
                    >
                      <ChevronLeft aria-hidden="true" />
                    </Button>
                    <Button
                      variant="secondary"
                      size="icon"
                      accessibleLabel={labels.next}
                      onClick={() => step(1)}
                    >
                      <ChevronRight aria-hidden="true" />
                    </Button>
                  </div>
                )}
              </div>
              <section className="ds-gallery-viewer__info" aria-label={labels.details}>
                <h3>{selected.caption || labels.details}</h3>
                <PhotoInfo photo={selected} labels={labels} />
              </section>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
