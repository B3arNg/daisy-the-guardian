"use client";

import { useEffect, useId, useRef } from 'react';
import PixelIcon, { type IconName } from './PixelIcon';

/**
 * Modal window built on <dialog>: the browser handles the focus trap, Escape and inert background.
 * Focus returns to the element that opened it.
 */
export default function GameWindow({
  open,
  title,
  icon,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  icon?: IconName;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      opener.current = document.activeElement;
      d.showModal();
    } else if (!open && d.open) {
      d.close();
    }
  }, [open]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const handleClose = () => {
      onClose();
      if (opener.current instanceof HTMLElement) opener.current.focus();
    };
    d.addEventListener('close', handleClose);
    return () => d.removeEventListener('close', handleClose);
  }, [onClose]);

  return (
    <dialog
      ref={ref}
      className="px-dialog"
      aria-labelledby={titleId}
      onClick={e => {
        // click on the backdrop (the dialog element itself) closes
        if (e.target === ref.current) ref.current?.close();
      }}
    >
      {open && (
        <div className="px-frame pop-in flex max-h-[calc(100dvh-48px)] flex-col sm:max-h-[calc(100dvh-64px)]">
          <div className="flex items-start justify-between gap-3 border-b-2 border-ink bg-paper-2 px-4 pt-3 pb-2">
            <h2 id={titleId} className="px-plaque font-display -mt-7 text-lg sm:text-xl">
              {icon && <PixelIcon name={icon} size={2} />}
              {title}
            </h2>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className="px-btn px-btn--quiet !min-h-11 !min-w-11 !px-0"
              aria-label="Đóng"
            >
              <PixelIcon name="close" size={2} color="#2b1a16" />
            </button>
          </div>
          <div className="px-scroll min-h-0 flex-1 px-4 py-4 sm:px-6">{children}</div>
          {footer && <div className="border-t-2 border-ink bg-paper-2 px-4 py-3 sm:px-6">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}
