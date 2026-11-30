/**
 * Story-map sizing. The SVG is scaled to the panel width, but never below
 * MIN_SCALE; below that the panel scrolls sideways instead. Labels are drawn
 * at LABEL_UNITS so that at MIN_SCALE they are still >= 11 px on screen.
 */
export const MIN_SCALE = 0.75;
export const MIN_LABEL_PX = 11;
export const LABEL_UNITS = Math.ceil(MIN_LABEL_PX / MIN_SCALE);

export interface MapFit {
  /** Rendered width of the SVG in px. */
  width: number;
  /** Effective scale (rendered px per drawing unit). */
  scale: number;
  /** True when the content is wider than the panel (show a scroll hint). */
  scrolls: boolean;
}

export function fitMap(panelWidth: number, contentWidth: number): MapFit {
  const raw = panelWidth > 0 ? panelWidth / contentWidth : 1;
  const scale = Math.min(1, Math.max(MIN_SCALE, raw));
  const width = contentWidth * scale;
  return { width, scale, scrolls: width > panelWidth + 0.5 };
}
