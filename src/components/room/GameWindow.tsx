"use client";

import { useEffect, useId, useRef } from 'react';
import PixelIcon, { type IconName } from './PixelIcon';

/**
 * Modal window built on <dialog>: Escape and the inert background stay native.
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
  const book = icon === 'book';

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
      if (opener.current instanceof HTMLElement) opener.current.focus({ preventScroll: true });
    };
    d.addEventListener('close', handleClose);
    return () => d.removeEventListener('close', handleClose);
  }, [onClose]);

  return (
    <dialog
      ref={ref}
      className="px-dialog room-dialog"
      data-window={icon}
      aria-labelledby={titleId}
      onKeyDown={e => {
        if (e.key !== 'Tab' || e.ctrlKey || e.altKey || e.metaKey) return;
        // Chromium otherwise visits the browser chrome for one Tab at the boundary.
        const controls = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(
          'button, a[href], input, select, textarea, [tabindex]',
        )).filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length > 0);
        const first = controls[0], last = controls.at(-1);
        const boundary = e.shiftKey ? first : last;
        const next = e.shiftKey ? last : first;
        if (e.target === boundary && next) {
          e.preventDefault();
          next.focus();
        }
      }}
      onClick={e => {
        // click on the backdrop (the dialog element itself) closes
        if (e.target === ref.current) ref.current?.close();
      }}
    >
      {open && (
        <div className="window-sheet pop-in" data-binding={book ? 'cloth' : 'wood'}>
          <header className="window-head">
            {book ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img className="writing-set pixelated" src="/game/diary-writing-set.png" width={84} height={58} alt="" />
            ) : icon && <span className="window-emblem"><PixelIcon name={icon} size={4} /></span>}
            <h2 id={titleId} className="font-display">
              {title}
            </h2>
            {detail && <span className="window-count">{detail}</span>}
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className="window-close"
              title={book ? 'Gấp sổ (Esc)' : 'Đóng (Esc)'}
            >
              <span>{book ? 'Gấp sổ' : 'Đóng'}</span>
              <span className="close-ribbon" aria-hidden><PixelIcon name="close" size={1} /></span>
            </button>
          </header>
          <div className="window-body px-scroll">{children}</div>
          {footer && <div className="window-footer">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}
