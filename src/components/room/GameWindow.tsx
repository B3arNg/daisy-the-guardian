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
  detail,
  icon,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  detail?: string;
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
      className="px-dialog room-dialog"
      aria-labelledby={titleId}
      onClick={e => {
        // click on the backdrop (the dialog element itself) closes
        if (e.target === ref.current) ref.current?.close();
      }}
    >
      {open && (
        <div className="window-sheet pop-in">
          <header className="window-head">
            {icon && <span className="window-emblem"><PixelIcon name={icon} size={3} /></span>}
            <h2 id={titleId} className="font-display">
              {title}
            </h2>
            {detail && <span className="window-count">{detail}</span>}
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className="window-close"
              aria-label="Đóng"
            >
              <PixelIcon name="close" size={2} color="#2b1a16" />
            </button>
          </header>
          <div className="window-body px-scroll">{children}</div>
          {footer && <div className="window-footer">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}
