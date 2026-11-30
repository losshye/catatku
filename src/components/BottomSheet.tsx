import { useEffect, useId, useRef, type ReactNode } from 'react';

interface BottomSheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

function isOutsideRect(clientX: number, clientY: number, rect: DOMRect): boolean {
  return (
    clientX < rect.left ||
    clientX > rect.right ||
    clientY < rect.top ||
    clientY > rect.bottom
  );
}

export function BottomSheet({ open, title, onClose, children }: BottomSheetProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        } else {
          dialog.setAttribute('open', '');
        }
      }
    } else if (dialog.open) {
      if (typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    function handleNativeClose() {
      if (dialog) {
        dialog.returnValue = '';
      }
      onClose();
    }

    dialog.addEventListener('close', handleNativeClose);
    return () => {
      dialog.removeEventListener('close', handleNativeClose);
    };
  }, [onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;

    const supportsClosedBy =
      typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;
    if (supportsClosedBy) return;

    let pressedOutside = false;

    function handlePointerDown(e: PointerEvent) {
      if (!dialog) return;
      pressedOutside = isOutsideRect(e.clientX, e.clientY, dialog.getBoundingClientRect());
    }

    function handlePointerUp(e: PointerEvent) {
      if (!dialog || !pressedOutside) return;
      pressedOutside = false;
      if (isOutsideRect(e.clientX, e.clientY, dialog.getBoundingClientRect())) {
        if (typeof dialog.close === 'function') {
          dialog.close();
        } else {
          onClose();
        }
      }
    }

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [open, onClose]);

  function handleCloseClick() {
    const dialog = dialogRef.current;
    if (dialog && typeof dialog.close === 'function' && dialog.open) {
      dialog.close();
    } else {
      onClose();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="bottom-sheet m-0 mt-auto mx-auto max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border-t border-[var(--border)] bg-[var(--surface)] px-4 pt-2.5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-[var(--text)]"
    >
      <div
        aria-hidden="true"
        className="mx-auto mb-3 h-1 w-9 rounded-full bg-[var(--border-strong)]"
      />
      <div className="mb-4 flex items-center justify-between">
        <h1 id={titleId} className="text-lg font-semibold">
          {title}
        </h1>
        <button
          type="button"
          onClick={handleCloseClick}
          className="min-h-[44px] min-w-[44px] rounded-lg px-3 text-sm text-[var(--text-muted)]"
        >
          Tutup
        </button>
      </div>
      {open ? children : null}
    </dialog>
  );
}
