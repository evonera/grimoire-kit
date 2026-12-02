/**
 * Story themes: the object form of `meta.theme`. Pure, zero dependencies.
 * A theme is a few #rrggbb colours, one font from a fixed list, and maybe a preset name.
 * The UI turns it into --gk-* custom properties; nothing here touches the DOM.
 */
import type { ThemeObject } from "./types.ts";

/** Fixed font stacks. A story names one by key; free font strings are never accepted. */
export const THEME_FONTS: Record<string, string> = {
  sans: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  serif: "Charter, 'Bitstream Charter', 'Sitka Text', Cambria, Georgia, serif",
  book: "Baskerville, 'Baskerville Old Face', 'Hoefler Text', Garamond, 'Palatino Linotype', Palatino, serif",
  mono: "ui-monospace, 'SF Mono', Menlo, Consolas, 'Courier New', monospace",
};

type Look = { bg: string; text: string; accent: string; font: string };

export const THEME_PRESETS: Record<string, Look> = {
  ink: { bg: "#0b0f1a", text: "#ece6d6", accent: "#e0b84a", font: "serif" },
  midnight: { bg: "#0b1020", text: "#e6dfcc", accent: "#e0a030", font: "serif" },
  ember: { bg: "#1b1a1c", text: "#eadcb8", accent: "#e07b39", font: "mono" },
  parchment: { bg: "#f2e8d0", text: "#2b2118", accent: "#8a3b12", font: "book" },
  paper: { bg: "#ffffff", text: "#111111", accent: "#0b5cad", font: "sans" },
};

export const MIN_CONTRAST = 4.5;
/** Accent colours mark headings and buttons, so the WCAG large-text/UI floor applies. */
export const MIN_ACCENT_CONTRAST = 3;
/** The player's own colours when a theme sets only one of bg/text (same as the ink preset). */
const DEFAULT_BG = "#0b0f1a";
const DEFAULT_TEXT = "#ece6d6";
const HEX = /^#[0-9a-fA-F]{6}$/;
export const isHexColour = (v: unknown): v is string => typeof v === "string" && HEX.test(v);

/** WCAG 2 relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const ch = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
}

/** WCAG contrast ratio, 1 to 21. Both arguments must be #rrggbb. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const KEYS = ["preset", "bg", "text", "accent", "font"];
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

/** The theme with its preset filled in. Fields the story sets win over the preset. Unknown preset: ignored. */
export function effectiveTheme(theme: ThemeObject): Partial<Look> {
  const base = theme.preset !== undefined && own(THEME_PRESETS, theme.preset) ? THEME_PRESETS[theme.preset]! : {};
  const out: Partial<Look> = { ...base };
  for (const k of ["bg", "text", "accent", "font"] as const) if (theme[k] !== undefined) out[k] = theme[k];
  return out;
}

/** Plain-words problems with a theme object. Empty means usable. */
export function themeProblems(theme: ThemeObject): string[] {
  const out: string[] = [];
  for (const k of Object.keys(theme)) {
    if (!KEYS.includes(k)) out.push(`theme has an unknown field "${k}" (allowed: ${KEYS.join(", ")})`);
  }
  if (theme.preset !== undefined && !own(THEME_PRESETS, theme.preset)) {
    out.push(`theme preset "${theme.preset}" is unknown (choose one of: ${Object.keys(THEME_PRESETS).join(", ")})`);
  }
  const names = { bg: "background", text: "text", accent: "accent" };
  for (const k of ["bg", "text", "accent"] as const) {
    if (theme[k] !== undefined && !isHexColour(theme[k])) {
      out.push(`theme ${names[k]} colour "${theme[k]}" must look like #c9a227 (six hex digits, no short form)`);
    }
  }
  if (theme.font !== undefined && !own(THEME_FONTS, theme.font)) {
    out.push(`theme font "${theme.font}" is not in the list (choose one of: ${Object.keys(THEME_FONTS).join(", ")})`);
  }
  if (out.length === 0) {
    const e = effectiveTheme(theme);
    // A lone bg or text is judged against the player's default for the other one.
    const bg = e.bg ?? DEFAULT_BG;
    const text = e.text ?? DEFAULT_TEXT;
    if (e.bg || e.text) {
      const r = contrastRatio(text, bg);
      if (r < MIN_CONTRAST) out.push(`theme text on background has contrast ${r.toFixed(1)}:1, but at least ${MIN_CONTRAST}:1 is needed to be readable`);
    }
    if (e.accent) {
      const r = contrastRatio(e.accent, bg);
      if (r < MIN_ACCENT_CONTRAST) out.push(`theme accent on background has contrast ${r.toFixed(1)}:1, but at least ${MIN_ACCENT_CONTRAST}:1 is needed for headings and buttons to show`);
    }
  }
  return out;
}

function rgba(hex: string, a: number): string {
  const n = (i: number) => parseInt(hex.slice(i, i + 2), 16);
  return `rgba(${n(1)}, ${n(3)}, ${n(5)}, ${a})`;
}

/**
 * CSS custom properties for the player (--gk-*). A string theme (an old label) or a theme with
 * problems gives {}. Only properties the theme can derive are returned, so a partial theme leaves
 * the rest to the page defaults.
 */
export function themeVars(theme: string | ThemeObject | undefined): Record<string, string> {
  if (typeof theme !== "object" || theme === null || themeProblems(theme).length > 0) return {};
  const e = effectiveTheme(theme);
  const v: Record<string, string> = {};
  if (e.bg) {
    v["--gk-bg"] = e.bg;
    v["--gk-panel"] = rgba(e.bg, 0.9);
  }
  if (e.text) {
    v["--gk-text"] = e.text;
    v["--gk-choice-text"] = e.text;
    v["--gk-muted"] = rgba(e.text, 0.78);
  }
  if (e.accent) {
    v["--gk-accent"] = e.accent;
    v["--gk-choice-bg"] = rgba(e.accent, 0.12);
    v["--gk-choice-hover-bg"] = rgba(e.accent, 0.24);
  }
  if (e.font) {
    v["--gk-font"] = THEME_FONTS[e.font]!;
    v["--gk-font-display"] = THEME_FONTS[e.font]!;
  }
  return v;
}
