import { THEME_PRESETS, contrastRatio, effectiveTheme, themeProblems } from "@grimoire/engine";
import type { Story, ThemeObject } from "@grimoire/engine";

export type ThemeEdit = { ok: true; theme: ThemeObject | undefined } | { ok: false; message: string };

/** The story's theme as an object. An old text label counts as no theme. */
export const themeOf = (story: Story): ThemeObject => (typeof story.meta.theme === "object" && story.meta.theme !== null ? story.meta.theme : {});

/**
 * Apply one change to a theme. Returns the new theme (undefined when nothing is left), or a plain
 * refusal. A bad colour or low contrast never reaches the story, so undo only ever sees good themes.
 * A colour edit on a theme with no background or text first takes the "ink" preset, so the
 * contrast check always compares two real colours.
 */
export function editTheme(theme: ThemeObject, patch: Partial<Record<keyof ThemeObject, string | undefined>>): ThemeEdit {
  const next: ThemeObject = { ...theme };
  for (const [k, v] of Object.entries(patch) as Array<[keyof ThemeObject, string | undefined]>) {
    if (v === undefined || v === "") delete next[k];
    else next[k] = v;
  }
  if (("bg" in patch || "text" in patch || "accent" in patch) && !next.preset) {
    const e = effectiveTheme(next);
    if (!e.bg || !e.text) next.preset = "ink";
  }
  const problems = themeProblems(next);
  if (problems.length > 0) return { ok: false, message: plain(problems[0]!) };
  return { ok: true, theme: Object.keys(next).length > 0 ? next : undefined };
}

/** Choosing a preset replaces the whole look, so colours from the old look do not linger. */
export const choosePreset = (name: string): ThemeEdit => (name in THEME_PRESETS ? editTheme({}, { preset: name }) : { ok: false, message: "That preset does not exist." });

/** Contrast of the text colour on the background as the player will draw it, or undefined when either is unset. */
export function themeContrast(theme: ThemeObject): number | undefined {
  const e = effectiveTheme(theme);
  return e.bg && e.text ? contrastRatio(e.text, e.bg) : undefined;
}

function plain(problem: string): string {
  const s = problem.replace(/^theme /, "");
  return s.charAt(0).toUpperCase() + s.slice(1) + ".";
}

/** Put a theme (or none) into the story. */
export const withTheme = (s: Story, theme: ThemeObject | undefined): Story => {
  const { theme: _old, ...meta } = s.meta;
  return { ...s, meta: theme ? { ...meta, theme } : meta };
};
