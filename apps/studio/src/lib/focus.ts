import { useCallback, useRef } from "react";

/**
 * What to give focus back to when a dialog opened from code closes. Usually the focused element.
 * Items inside an open menu are about to be removed, so the menu's own button (named by the menu's aria-labelledby) is used instead.
 */
export function openerOf(el: Element | null): HTMLElement | null {
  if (!el || el === document.body) return null;
  const menu = el.closest('[role="menu"]');
  if (menu) {
    const trigger = document.getElementById(menu.getAttribute("aria-labelledby") ?? "");
    return trigger ?? null;
  }
  return el as HTMLElement;
}

/** Pass the result to a dialog's `onCloseAutoFocus`. Remembers the opener at the moment `open` turns true. */
export function useReturnFocus(open: boolean): (e: Event) => void {
  const opener = useRef<HTMLElement | null>(null);
  const was = useRef(false);
  if (open && !was.current) opener.current = openerOf(document.activeElement);
  was.current = open;
  return useCallback((e: Event) => {
    const el = opener.current;
    if (!el?.isConnected) return;
    e.preventDefault();
    el.focus();
  }, []);
}
