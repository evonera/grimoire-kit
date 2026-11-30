/**
 * Panel: a titled overlay sheet over a dimmed backdrop. Escape and the close
 * button (or a click on the backdrop) close it; focus moves into the sheet,
 * Tab stays inside it, and focus returns to where it was when it closes.
 */
import { useEffect, useId, useRef } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { Icon } from "./icons.tsx";

interface PanelProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Extra class for the sheet (width variants). */
  className?: string;
}

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), [href], select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Panel({ title, onClose, children, className = "" }: PanelProps) {
  const sheet = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const first = sheet.current?.querySelector<HTMLElement>("[data-autofocus]") ?? sheet.current;
    first?.focus({ preventScroll: true });
    return () => before?.focus({ preventScroll: true });
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !sheet.current) return;
    const items = Array.from(sheet.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) return;
    const first = items[0] as HTMLElement;
    const last = items[items.length - 1] as HTMLElement;
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === sheet.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="gk-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={sheet}
        className={`gk-sheet ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        <header className="gk-sheet__head">
          <h2 id={titleId} className="gk-sheet__title">{title}</h2>
          <button type="button" className="gk-iconbtn" onClick={onClose} aria-label={`Close ${title}`}>
            <Icon name="close" />
          </button>
        </header>
        <div className="gk-sheet__body">{children}</div>
      </div>
    </div>
  );
}
