/** Under this height (a phone on its side, or any phone with the keyboard open) the editor's fixed bars crowd out the writing area. */
export const SHORT_HEIGHT = 420;
/** Under this height even the top bar goes while a field in the page is focused. */
export const TINY_HEIGHT = 260;

export type Focus = "header" | "main" | null;

/** Which fixed bars the phone editor hides: while a field is focused and the screen is short, the field gets the space. */
export function hiddenChrome(height: number, focus: Focus): { bottomBar: boolean; tabStrip: boolean; header: boolean } {
  const short = focus !== null && height < SHORT_HEIGHT;
  return {
    bottomBar: short,
    tabStrip: short && focus === "main",
    // Never hide the bar that holds the focused field itself.
    header: focus === "main" && height < TINY_HEIGHT,
  };
}

/** Is this element something the on-screen keyboard opens for? */
export function isTextField(el: Element | null): boolean {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) return !/^(button|checkbox|radio|range|color|file|submit|reset|image)$/.test(el.type);
  return (el as HTMLElement).isContentEditable === true;
}
