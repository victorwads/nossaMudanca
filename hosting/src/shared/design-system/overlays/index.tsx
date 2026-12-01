import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from 'react';
import './sheet.css';

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  closeLabel: string;
  busy?: boolean;
  placement?: 'drawer';
  children: ReactNode;
}

/** Folha modal (diálogo nativo): fecha no Esc, no botão ou tocando fora. */
export function Sheet({ open, onClose, title, closeLabel, children, busy, placement }: SheetProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function handleBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (!busy && event.target === event.currentTarget) onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className="ds-sheet"
      data-placement={placement}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={handleBackdrop}
      onCancel={(event) => {
        if (busy) event.preventDefault();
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
        {open && children}
      </div>
    </dialog>
  );
}
