/** True when a key press lands inside an open menu or the menubar, where Delete must not delete the scene. */
export function inMenu(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('[role="menu"],[role="menubar"]') !== null;
}
