import {
  useLayoutEffect,
  useId,
  useRef,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import './sheet.css';

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  closeLabel: string;
  busy?: boolean;
  placement?: 'drawer';
  toolbar?: ReactNode;
  footer?: ReactNode;
  description?: string;
  focusOnClose?: RefObject<HTMLElement | null> | undefined;
  children: ReactNode;
}

/** Folha modal (diálogo nativo): fecha no Esc, no botão ou tocando fora. */
export function Sheet({
  open,
  onClose,
  title,
  closeLabel,
  children,
  busy,
  placement,
  toolbar,
  footer,
  description,
  focusOnClose,
}: SheetProps) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // React's autoFocus runs before a closed dialog becomes focusable.
      dialog.querySelector<HTMLElement>('[data-sheet-autofocus="true"]')?.focus();
    }
    if (!open && dialog.open) {
      dialog.close();
      focusOnClose?.current?.focus();
    }
  }, [open, focusOnClose]);

  function handleBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (busy || event.target !== event.currentTarget) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (
      event.clientX < bounds.left ||
      event.clientX >= bounds.right ||
      event.clientY < bounds.top ||
      event.clientY >= bounds.bottom
    )
      onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className="ds-sheet"
      data-placement={placement}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClick={handleBackdrop}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="ds-sheet__body">
        <div className="ds-sheet__header">
          <h2 id={titleId} className="ds-title ds-title--2">
            {title}
          </h2>
          <button
            type="button"
            className="ds-button ds-button--ghost ds-button--icon"
            onClick={onClose}
            aria-label={closeLabel}
            disabled={busy}
          >
            ×
          </button>
        </div>
        {open && description && (
          <p id={descriptionId} className="ds-text">
            {description}
          </p>
        )}
        {open &&
          (placement === 'drawer' ? (
            <>
              {toolbar && <div className="ds-sheet__toolbar">{toolbar}</div>}
              <div className="ds-sheet__scroll">{children}</div>
              {footer && <div className="ds-sheet__footer">{footer}</div>}
            </>
          ) : (
            <>
              {children}
              {footer && <div className="ds-sheet__footer">{footer}</div>}
            </>
          ))}
      </div>
    </dialog>
  );
}
